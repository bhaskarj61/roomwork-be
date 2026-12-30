import { guardNewGrant } from './webhook-inbox.js';
import { applyPayment } from './state.js';
import { paymentError } from './config.js';

/** Purchase state and existing allowance ledger share one PostgreSQL commit. */
export class PostgresLivePaymentRepository {
  constructor(pool, stagingId) { this.pool=pool;this.stagingId=stagingId; }
  async ordersPaused() { const r=await this.pool.query('SELECT new_orders_paused FROM live_payment_runtime WHERE staging_id=$1',[this.stagingId]);return r.rows[0]?.new_orders_paused===true; }
  async pauseOrders(paused) { await this.pool.query('INSERT INTO live_payment_runtime(staging_id,new_orders_paused) VALUES($1,$2) ON CONFLICT(staging_id) DO UPDATE SET new_orders_paused=EXCLUDED.new_orders_paused,changed_at=now()',[this.stagingId,paused]); }
  async isGoogleUser(userId) { const r=await this.pool.query('SELECT id FROM users WHERE id=$1 AND google_sub IS NOT NULL',[userId]);return Boolean(r.rowCount); }
  async ensureIntent(intent) {
    const r=await this.pool.query(`INSERT INTO live_payment_purchases(id,user_id,idempotency_key,receipt,staging_id,data) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,idempotency_key) DO NOTHING RETURNING data`,[intent.id,intent.userId,intent.idempotencyKey,intent.receipt,this.stagingId,JSON.stringify(intent)]);
    if(r.rowCount) return {created:true,purchase:r.rows[0].data};
    const old=await this.pool.query('SELECT data FROM live_payment_purchases WHERE user_id=$1 AND idempotency_key=$2 AND staging_id=$3',[intent.userId,intent.idempotencyKey,this.stagingId]);
    if(!old.rowCount || old.rows[0].data.planId!==intent.planId) throw paymentError('This purchase token is already associated with a different offer.',409);
    return {created:false,purchase:old.rows[0].data};
  }
  async get(id,userId) { const r=await this.pool.query('SELECT data FROM live_payment_purchases WHERE id=$1 AND staging_id=$2 AND ($3::text IS NULL OR user_id=$3)',[id,this.stagingId,userId??null]);return r.rows[0]?.data ?? null; }
  async byOrder(orderId) { const r=await this.pool.query('SELECT data FROM live_payment_purchases WHERE provider_order_id=$1 AND staging_id=$2',[orderId,this.stagingId]);return r.rows[0]?.data ?? null; }
  async uncertain(id) { await this.pool.query(`UPDATE live_payment_purchases SET data=jsonb_set(data,'{status}','"creation_uncertain"'::jsonb) WHERE id=$1 AND staging_id=$2 AND provider_order_id IS NULL`,[id,this.stagingId]); }
  async bindOrder(id,orderId) {
    const r=await this.pool.query(`UPDATE live_payment_purchases SET provider_order_id=$3,data=data||jsonb_build_object('orderId',$3::text,'status','created') WHERE id=$1 AND staging_id=$2 AND (provider_order_id IS NULL OR provider_order_id=$3) RETURNING data`,[id,this.stagingId,orderId]);
    if (!r.rowCount) throw paymentError('Order could not be bound to the purchase.',409);return r.rows[0].data;
  }
  async event(eventId,kind,paymentId,digest) {
    await this.pool.query('INSERT INTO live_payment_events(event_id,kind,payment_id,body_digest) VALUES($1,$2,$3,$4) ON CONFLICT(event_id) DO NOTHING',[eventId,kind,paymentId,digest]);
    const r=await this.pool.query('SELECT kind,payment_id,body_digest,processed FROM live_payment_events WHERE event_id=$1',[eventId]);
    const e=r.rows[0];if(e.kind!==kind || e.payment_id!==paymentId || e.body_digest!==digest) throw paymentError('Webhook event identity mismatch.',409);return e;
  }
  async finishEvent(id) { await this.pool.query('UPDATE live_payment_events SET processed=true WHERE event_id=$1',[id]); }
  async settle(id,payment,refunds) {
    // Existing saved-report accounting locks users, then credit_accounts. Match that order.
    const client=await this.pool.connect();
    try {
      await client.query('BEGIN');
      const owner=await client.query('SELECT user_id FROM live_payment_purchases WHERE id=$1 AND staging_id=$2',[id,this.stagingId]);
      if(!owner.rowCount) throw paymentError('Purchase not found.',404);
      const userId=owner.rows[0].user_id;
      await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[userId]);
      await client.query('INSERT INTO credit_accounts(user_id,account) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING',[userId,JSON.stringify({trialGranted:1,trialConsumed:0,createdAt:new Date().toISOString()})]);
      const a=await client.query('SELECT account FROM credit_accounts WHERE user_id=$1 FOR UPDATE',[userId]);
      const row=await client.query('SELECT data FROM live_payment_purchases WHERE id=$1 AND staging_id=$2 FOR UPDATE',[id,this.stagingId]);
      const rs=await client.query('SELECT data FROM credit_reservations WHERE user_id=$1',[userId]);
      const result=applyPayment(row.rows[0].data,a.rows[0].account,rs.rows.map(r=>r.data),payment,refunds);
      if(row.rows[0].data.status==='abandoned'&&result.purchase.status!=='abandoned'){
        // Preserve the original observation when a late payment resumes settlement.
        const audit=result.purchase.checkoutReconciliation;
        if(audit?.events) audit.events=[...audit.events,{kind:'payment_observed_after_abandonment',recordedAt:new Date().toISOString(),paymentId:payment.id,status:result.purchase.status}];
      }
      for(const e of result.ledger)e.event=e.event.replace('test_payment_','live_payment_');
      if(result.ledger.some(e=>e.credits>0)) await guardNewGrant(client,'live',row.rows[0].data,payment.id,refunds);
      await client.query('UPDATE credit_accounts SET account=$2 WHERE user_id=$1',[userId,JSON.stringify(result.account)]);
      await client.query('UPDATE live_payment_purchases SET provider_payment_id=$2,data=$3 WHERE id=$1',[id,result.purchase.paymentId,JSON.stringify(result.purchase)]);
      for (const e of result.ledger) await client.query('INSERT INTO credit_ledger(id,user_id,data) VALUES($1,$2,$3)',[e.id,userId,JSON.stringify(e)]);
      await client.query('COMMIT');return result.purchase;
    } catch(e) { await client.query('ROLLBACK');throw e; } finally { client.release(); }
  }
}
