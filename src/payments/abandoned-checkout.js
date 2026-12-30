import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Local checkout expiry, NOT provider cancellation or a financial terminal state.
export const ABANDONED_CHECKOUT_POLICY=Object.freeze({version:'unpaid-checkout-24h-v1',minimumAgeMs:24*60*60*1000,verificationTtlMs:60*1000});
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const purchaseFingerprint=row=>digest([row.id,row.user_id,row.staging_id,row.provider_order_id,row.provider_payment_id,row.created_at,row.data]);

export function assertAbandonmentCandidate(row,config,now=Date.now()){
 const p=row?.data,age=ABANDONED_CHECKOUT_POLICY.minimumAgeMs;
 assert.ok(config?.enabled&&config.mode==='live'&&p?.mode==='live','Verified Live identity required');
 assert.ok(['created','abandoned'].includes(p.status),'Only bound, unattempted checkouts are eligible');
 assert.ok(p.id===row.id&&p.userId===row.user_id&&p.stagingId===row.staging_id&&row.staging_id===config.stagingId&&p.merchantId===config.merchantId,'Purchase scope mismatch');
 assert.ok(/^order_[A-Za-z0-9]{1,100}$/.test(row.provider_order_id||'')&&p.orderId===row.provider_order_id&&typeof p.receipt==='string'&&p.receipt.length>0,'Order binding required');
 assert.ok(!row.provider_payment_id&&!p.paymentId&&p.grantApplied===false&&!p.fulfilledAt&&!p.refundedAt&&!p.reviewReason&&Object.keys(p.refunds||{}).length===0,'Financial history requires ordinary reconciliation');
 assert.ok(Number.isSafeInteger(p.amount)&&p.amount>0&&p.currency==='INR','Purchase amount invalid');
 assert.ok([row.created_at,p.createdAt].every(d=>Number.isFinite(Date.parse(d))&&now-Date.parse(d)>=age),'Checkout has not reached the 24-hour expiration boundary');
 if(p.status==='abandoned')assertRecordedAbandonment(row);
 return p;
}
export function assertRecordedAbandonment(row){
 const a=row.data.checkoutReconciliation,events=a?.events;
 assert.ok(a?.policy===ABANDONED_CHECKOUT_POLICY.version&&Array.isArray(events)&&events.length>0,'Abandonment audit missing');
 const e=events.find(e=>e.kind==='abandoned_unpaid');
 assert.ok(e?.orderId===row.provider_order_id&&Number.isFinite(Date.parse(e.recordedAt))&&Number.isFinite(Date.parse(e.verifiedAt))&&e.evidence?.attempts===0&&e.evidence?.payments===0&&e.evidence?.amountPaid===0&&e.evidence?.amountDue===row.data.amount,'Abandonment audit invalid');
}
function assertEmptyOrder(order,p){
 assert.ok(order?.id===p.orderId&&order.receipt===p.receipt&&order.amount===p.amount&&order.currency===p.currency&&order.status==='created'&&order.attempts===0&&order.amount_paid===0&&order.amount_due===p.amount,'Provider did not confirm an unpaid, unattempted order');
}
export async function verifyUnpaidCheckout(row,config,{fetchOrder,fetchAttempts,now=Date.now}={}){
 const started=now(),p=assertAbandonmentCandidate(row,config,started);
 // Independent collection plus a second order read detects a new attempt between reads.
 const first=await fetchOrder(p.orderId);assertEmptyOrder(first,p);
 const attempts=await fetchAttempts(p.orderId);
 assert.ok(attempts?.entity==='collection'&&attempts.count===0&&Array.isArray(attempts.items)&&attempts.items.length===0,'Provider payment attempts are not empty');
 const last=await fetchOrder(p.orderId);assertEmptyOrder(last,p);
 const checked=now();assert.ok(checked>=started&&checked-started<=ABANDONED_CHECKOUT_POLICY.verificationTtlMs,'Provider verification expired');
 return {policy:ABANDONED_CHECKOUT_POLICY.version,fingerprint:purchaseFingerprint(row),startedAt:new Date(started).toISOString(),verifiedAt:new Date(checked).toISOString(),evidence:{attempts:0,payments:0,amountPaid:0,amountDue:p.amount},orderId:p.orderId};
}
export function assertFreshVerification(row,proof,config,now=Date.now()){
 assertAbandonmentCandidate(row,config,now);
 assert.ok(proof?.policy===ABANDONED_CHECKOUT_POLICY.version&&proof.fingerprint===purchaseFingerprint(row)&&proof.orderId===row.provider_order_id,'Purchase changed during provider verification');
 const start=Date.parse(proof.startedAt),end=Date.parse(proof.verifiedAt);
 assert.ok(Number.isFinite(start)&&Number.isFinite(end)&&now>=end&&end>=start&&now-start<=ABANDONED_CHECKOUT_POLICY.verificationTtlMs,'Provider verification expired');
 assert.deepEqual(proof.evidence,{attempts:0,payments:0,amountPaid:0,amountDue:row.data.amount});
}

export class AbandonedCheckoutReconciler{
 constructor(pool,config,provider,{now=Date.now}={}){this.pool=pool;this.config=config;this.provider=provider;this.now=now;}
 async inspect(id){
  const {rows}=await this.pool.query('SELECT * FROM live_payment_purchases WHERE id=$1 AND staging_id=$2',[id,this.config.stagingId]);
  assert.equal(rows.length,1,'Purchase not found in verified scope');const row=rows[0];
  assertAbandonmentCandidate(row,this.config,this.now());
  await assertNoFinancialActivity(this.pool,row);
  const proof=await verifyUnpaidCheckout(row,this.config,{fetchOrder:x=>this.provider.order(x),fetchAttempts:x=>this.provider.orderPaymentCollection(x),now:this.now});
  return {row,proof};
 }
 async reconcile(id,{apply=false}={}){
  const {row,proof}=await this.inspect(id);
  if(!apply)return {classification:'eligible_unpaid',changed:false,proof};
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   // Recheck and hold maintenance controls through commit, not just once per CLI batch.
   const starts=(await client.query('SELECT new_starts FROM production_beta_control WHERE singleton=true FOR SHARE')).rows[0];
   const orders=(await client.query('SELECT new_orders_paused FROM live_payment_runtime WHERE staging_id=$1 FOR SHARE',[this.config.stagingId])).rows[0];
   assert.equal(starts?.new_starts,false,'New starts are not paused');
   assert.equal(orders?.new_orders_paused,true,'New orders are not paused');
   // Same lock order as settlement; no network call while financial rows are locked.
   await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[row.user_id]);
   await client.query('SELECT account FROM credit_accounts WHERE user_id=$1 FOR UPDATE',[row.user_id]);
   const current=(await client.query('SELECT * FROM live_payment_purchases WHERE id=$1 AND staging_id=$2 FOR UPDATE',[id,this.config.stagingId])).rows[0];
   if(current?.data.status==='abandoned'){
    // A concurrent reconciler may have committed first. Check its provenance, not overwrite it.
    assertAbandonmentCandidate(current,this.config,this.now());
    assert.equal(current.provider_order_id,row.provider_order_id,'Order changed');
    const original={...current,data:{...current.data,status:row.data.status}};
    if(row.data.checkoutReconciliation===undefined)delete original.data.checkoutReconciliation;
    assertFreshVerification(original,proof,this.config,this.now());
    await assertNoFinancialActivity(client,current);
    await client.query('COMMIT');return {classification:'abandoned_unpaid',changed:false};
   }
   assertFreshVerification(current,proof,this.config,this.now());
   await assertNoFinancialActivity(client,current);
   const at=new Date(this.now()).toISOString(),p=structuredClone(current.data);
   const previous=p.checkoutReconciliation?.events??[];
   assert.ok(Array.isArray(previous),'Invalid audit history');
   p.status='abandoned';p.checkoutReconciliation={policy:proof.policy,events:[...previous,{kind:'abandoned_unpaid',recordedAt:at,verifiedAt:proof.verifiedAt,orderId:p.orderId,evidence:proof.evidence}]};
   await client.query('UPDATE live_payment_purchases SET data=$3 WHERE id=$1 AND staging_id=$2',[id,this.config.stagingId,JSON.stringify(p)]);
   await client.query('COMMIT');return {classification:'abandoned_unpaid',changed:true};
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 }
}
export async function assertNoFinancialActivity(client,row){
 const history=await client.query("SELECT count(*)::int AS count FROM credit_ledger WHERE data->>'grantId'=$1",[row.id]);
 assert.equal(history.rows[0].count,0,'Purchase has credit history');
 // An inbox event may precede provider visibility. Fail closed even before its order is known.
 const pending=await client.query('SELECT count(*)::int AS pending FROM live_payment_events WHERE NOT processed');
 assert.equal(pending.rows[0].pending,0,'Live webhook inbox is not drained');
}
