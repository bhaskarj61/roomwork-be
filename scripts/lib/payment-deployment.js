// Read-only release evidence. Strict draining remains the default. This exception
// is only for the reviewed additive 012 analytics migration, never payment changes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyUnpaidCheckout,assertNoFinancialActivity} from '../../src/payments/abandoned-checkout.js';
export function assertAnalyticsMigrationScope(files) {
 assert.ok(files.filter(f=>!f.applied).every(f=>f.name==='012_google_ads.sql'), 'Analytics release cannot apply other migrations');
}
export async function readPaymentDrain(pool,{allowUnattemptedCreated=false,liveConfig,fetchOrder,fetchAttempts,now=Date.now}={}) {
 const result={};
 for(const mode of ['test','live']) {
  const rows=(await pool.query(`SELECT id,user_id,provider_order_id,provider_payment_id,staging_id,created_at,data FROM ${mode}_payment_purchases WHERE data->>'status' IN ('creating','creation_uncertain','created','pending','refund_pending','manual_review','abandoned') ORDER BY id`)).rows;
  const pendingEvents=(await pool.query(`SELECT count(*)::int AS pending FROM ${mode}_payment_events WHERE NOT processed`)).rows[0].pending;
  let verifiedUnattempted=0,verifiedAbandoned=0;
  // Reverify durable abandonment on EVERY strict check; never trust age or a marker alone.
  for(const row of rows.filter(r=>r.data.status==='abandoned')){
   assert.equal(mode,'live','Test abandoned states require manual review');
   assert.equal(pendingEvents,0,'Pending webhook events require ordinary reconciliation');
   await assertNoFinancialActivity(pool,row);
   await verifyUnpaidCheckout(row,liveConfig,{fetchOrder,fetchAttempts,now});
   verifiedAbandoned++;
  }
  if(allowUnattemptedCreated && mode==='live' && rows.length && !pendingEvents) {
   assert.ok(rows.length<=100,'Too many purchases for bounded release inspection');
   for(const row of rows) {
    const p=row.data;
    if(p.status!=='created')continue;
    // Never infer safety from age alone, or from an order without a known binding.
    assert.ok(liveConfig?.enabled && liveConfig.mode==='live' && p.mode==='live' &&
     row.staging_id===liveConfig.stagingId && p.stagingId===row.staging_id && p.merchantId===liveConfig.merchantId &&
     p.orderId===row.provider_order_id && /^order_[A-Za-z0-9]{1,100}$/.test(row.provider_order_id||'') &&
     !row.provider_payment_id && !p.paymentId && p.grantApplied===false && !p.refundedAt &&
     Object.keys(p.refunds||{}).length===0 && Number.isSafeInteger(p.amount) && p.amount>0 && p.currency==='INR' &&
     Number.isFinite(Date.parse(row.created_at)) && now()-Date.parse(row.created_at)>=30*60*1000,
     'Created purchase is not eligible for read-only analytics release verification');
    const ledger=(await pool.query("SELECT count(*)::int AS count FROM credit_ledger WHERE data->>'grantId'=$1",[row.id])).rows[0].count;
    assert.equal(ledger,0,'Purchase has credit history; strict drain required');
    const order=await fetchOrder(row.provider_order_id), attempts=await fetchAttempts(row.provider_order_id);
    assert.ok(order?.id===p.orderId && order.receipt===p.receipt && order.amount===p.amount && order.currency===p.currency &&
      order.status==='created' && order.attempts===0 && order.amount_paid===0 && order.amount_due===p.amount &&
      attempts?.entity==='collection' && attempts.count===0 && Array.isArray(attempts.items) && attempts.items.length===0,
      'Provider does not confirm an unpaid order with zero attempts');
    // A provider attempt after this read is safe only because existing payment
    // processing stays online and this release does not alter its schema or code.
    verifiedUnattempted++;
   }
  }
  result[mode]={fingerprint:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),outstanding:rows.length,verifiedUnattempted,verifiedAbandoned,blocking:rows.length-verifiedUnattempted-verifiedAbandoned,pendingEvents};
 }
 return result;
}
