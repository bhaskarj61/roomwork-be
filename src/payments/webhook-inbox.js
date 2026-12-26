import { paymentError } from './config.js';

// The receiver stores only identifiers + digest after signature and merchant validation.
// A new worker can resume committed deliveries if the process exits after responding.
export class WebhookInbox {
  constructor(pool, mode, scope) {
    if (!pool || !scope || !['live','test'].includes(mode)) throw Error('Invalid webhook receiver.');
    this.pool=pool;
    this.table=mode==='live'?'live_payment_events':'test_payment_events';
    this.scope=scope;
  }
  async ready() {
    await this.pool.query(`SELECT receiver_scope,refund_id,attempt_count,next_attempt_at,last_failure FROM ${this.table} LIMIT 0`);
  }
  async accept(e) {
    const args=[e.event_id,e.kind,e.payment_id,e.body_digest,this.scope,e.refund_id];
    // A redelivery may adopt a pre-migration pending row only with the exact same signed identity.
    const r=await this.pool.query(`
      INSERT INTO ${this.table} AS old
        (event_id,kind,payment_id,body_digest,receiver_scope,refund_id,next_attempt_at)
      SELECT $1,$2,$3,$4,$5,$6,now()
        FROM pg_advisory_xact_lock(hashtextextended($3::text,761)) WHERE true
      ON CONFLICT(event_id) DO UPDATE SET
        receiver_scope=EXCLUDED.receiver_scope, refund_id=EXCLUDED.refund_id,
        next_attempt_at=CASE WHEN old.receiver_scope IS NULL AND NOT old.processed THEN now() ELSE old.next_attempt_at END
      WHERE old.kind=EXCLUDED.kind AND old.payment_id=EXCLUDED.payment_id
        AND old.body_digest=EXCLUDED.body_digest
        AND (old.receiver_scope IS NULL OR old.receiver_scope=EXCLUDED.receiver_scope)
      RETURNING processed,attempt_count,next_attempt_at`,args);
    if (!r.rowCount) throw paymentError('Webhook event identity mismatch.',409);
    return r.rows[0];
  }
  async claim() {
    // Never hold a DB transaction open during provider network calls.
    const r=await this.pool.query(`
      WITH due AS (
        SELECT event_id FROM ${this.table} WHERE receiver_scope=$1 AND NOT processed
          AND next_attempt_at<=now() ORDER BY next_attempt_at,event_id
        FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE ${this.table} AS e
        SET next_attempt_at=now()+interval '2 minutes',attempt_count=e.attempt_count+1
        FROM due WHERE e.event_id=due.event_id
        RETURNING e.event_id,e.kind,e.payment_id,e.refund_id,e.attempt_count`,[this.scope]);
    return r.rows[0];
  }
  async finish(job, failure=null) {
    const retry=failure && job.attempt_count<20;
    const delay=retry?Math.min(900,5*2**(job.attempt_count-1)):null;
    await this.pool.query(`
      UPDATE ${this.table} SET processed=$4, last_failure=$5,
        next_attempt_at=CASE WHEN $6::int IS NULL THEN NULL ELSE now()+$6::int*interval '1 second' END
      WHERE receiver_scope=$1 AND event_id=$2 AND attempt_count=$3 AND NOT processed`,
      [this.scope,job.event_id,job.attempt_count,!failure,failure,delay]);
    return Boolean(retry);
  }
}

// A signature-verified refund may be durable before provider reads reflect it.
// Serialize acceptance vs. a new grant by payment. A lock collision only delays another
// transaction. Recheck on a separate statement using the default READ COMMITTED snapshot.
export async function guardNewGrant(client,mode,purchase,paymentId,refunds) {
  const table=mode==='live'?'live_payment_events':'test_payment_events';
  const scope=JSON.stringify([purchase.stagingId,purchase.merchantId??null]);
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text,761))',[paymentId]);
  const {rows}=await client.query(`
    SELECT kind,refund_id FROM ${table} WHERE receiver_scope=$1 AND payment_id=$2
      AND NOT processed AND kind IN ('refund.created','refund.processed')`,[scope,paymentId]);
  for(const item of rows) {
    const refund=refunds.find(r=>r.id===item.refund_id && r.payment_id===paymentId);
    // A failed refund can only clear a creation notification, never one reporting success.
    if(!refund || item.kind==='refund.processed' || refund.status!=='failed') {
      throw paymentError('A refund notification is pending verification.',503);
    }
  }
}

// Exported for isolated restart / duplicate / API-lag tests. No request body is persisted.
export async function processNext(inbox,service,log) {
  const job=await inbox.claim();
  if (!job) return false;
  try {
    await service.reconcileEvent(job);
  } catch (err) {
    const failure=err?.statusCode===409?'mismatch':err?.statusCode===503?'not_ready':'processing_error';
    const retry=await inbox.finish(job,failure);
    const fields={eventId:job.event_id,kind:job.kind,attempt:job.attempt_count,failure};
    if (retry) log.warn(fields,'Webhook pending reconciliation');
    else log.error(fields,'Webhook needs manual review');
    return true;
  }
  await inbox.finish(job);
  return true;
}

export function attachInbox(app,service,inbox) {
  let timer, running, closed=false;
  function wake() {
    if (closed || running) return;
    running=(async()=>{
      for (let i=0; i<10 && !closed; i++) {
        if (!await processNext(inbox,service,app.log)) break;
      }
    })().catch(()=>app.log.error('Webhook inbox unavailable. Will retry.'))
      .finally(()=>{running=null;});
  }
  app.addHook('onReady',async()=>{
    await inbox.ready();
    timer=setInterval(wake,5000);
    timer.unref();
    wake();
  });
  app.addHook('onClose',async()=>{closed=true; clearInterval(timer);await running;});
  return ()=>setImmediate(wake);
}
