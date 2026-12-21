import { randomUUID } from 'node:crypto';
import { paymentError } from './config.js';

export function newIntent(userId, plan, idempotencyKey, stagingId) {
  const id=randomUUID();
  return { id,userId,idempotencyKey,receipt:'rwtest_'+id.replaceAll('-',''),stagingId,planId:plan.id,amount:plan.pricePaise,currency:'INR',credits:plan.interviewCredits,durationSeconds:plan.maxDurationSeconds,status:'creating',orderId:null,paymentId:null,grantApplied:false,createdAt:new Date().toISOString(),refunds:{} };
}

export function validateProviderOrder(order, purchase) {
  if (!order || !/^order_[A-Za-z0-9]{1,100}$/.test(order.id) || order.receipt !== purchase.receipt || order.amount !== purchase.amount || order.currency !== 'INR') throw paymentError('Test order does not match the server purchase.',409);
}
export function validateProviderPayment(payment, purchase) {
  if (!payment || !/^pay_[A-Za-z0-9]{1,100}$/.test(payment.id) || payment.order_id !== purchase.orderId || payment.amount !== purchase.amount || payment.currency !== 'INR') throw paymentError('Test payment does not match the server purchase.',409);
  if (purchase.paymentId && purchase.paymentId !== payment.id) throw paymentError('This Test order was already settled with another payment.',409);
}

/** Pure accounting transition, used only inside the same locked PostgreSQL transaction. */
export function applyPayment(purchase, account, reservations, payment, refundList, now = new Date().toISOString()) {
  validateProviderPayment(payment,purchase);
  const p=structuredClone(purchase), a=structuredClone(account), ledger=[];
  if (p.refundedAt) return { purchase:p,account:a,ledger };
  p.refunds ??= {};
  for (const r of refundList) {
    if (!/^rfnd_[A-Za-z0-9]{1,100}$/.test(r.id) || r.payment_id !== payment.id || !Number.isSafeInteger(r.amount) || r.amount<=0 || r.amount>p.amount || !['pending','processed','failed'].includes(r.status)) throw paymentError('Test refund could not be matched.',409);
    if (r.currency && r.currency !== 'INR') throw paymentError('Test refund currency does not match.',409);
    if (p.refunds[r.id]?.status !== 'processed') p.refunds[r.id]={ id:r.id,amount:r.amount,status:r.status };
  }
  const refunds=Object.values(p.refunds), processed=refunds.filter(r=>r.status==='processed').reduce((n,r)=>n+r.amount,0);
  const pending=refunds.some(r=>r.status==='pending');
  if (processed>p.amount || (processed>0 && processed!==p.amount) || ((payment.amount_refunded||0)>0 && processed!==p.amount)) {
    p.status='manual_review';p.reviewReason='Partial or inconsistent Test refund requires manual review.';return { purchase:p,account:a,ledger };
  }
  if (processed===p.amount) {
    if (p.grantApplied) {
      const used=(a.pack?.consumed ?? 0)!==p.consumedAtGrant;
      const reserved=reservations.some(r=>r.planId==='prep_pack' && r.status==='reserved');
      if (used || reserved || !a.pack || a.pack.granted-a.pack.consumed<p.credits) {
        p.status='manual_review';p.reviewReason='Test pack was used or reserved; no automatic reversal.';return { purchase:p,account:a,ledger };
      }
      a.pack.granted-=p.credits;
      if (!p.packExisted && !a.pack.granted && !a.pack.consumed) delete a.pack;
      p.grantApplied=false;
      ledger.push({ id:randomUUID(),userId:p.userId,grantId:p.id,event:'test_payment_refunded',planId:'prep_pack',sourcePlanId:p.planId,credits:-p.credits,createdAt:now });
    }
    p.status='refunded';p.refundedAt=now;p.paymentId=payment.id;
    return { purchase:p,account:a,ledger };
  }
  if (pending) { p.status='refund_pending';return { purchase:p,account:a,ledger }; }
  // A delayed failure from another attempt never revokes or relabels a grant.
  if (p.grantApplied) { p.status='granted';return { purchase:p,account:a,ledger }; }
  if (p.status==='manual_review') return { purchase:p,account:a,ledger };
  if (payment.status!=='captured' || payment.captured!==true || (payment.amount_refunded||0)!==0) {
    p.status=payment.status==='failed'?'failed':'pending';return { purchase:p,account:a,ledger };
  }
  if (a.pack && a.pack.planId!=='prep_pack') { p.status='manual_review';p.reviewReason='Existing allowance requires manual review.';return { purchase:p,account:a,ledger }; }
  p.packExisted=Boolean(a.pack);p.consumedAtGrant=a.pack?.consumed ?? 0;
  a.pack={ ...(a.pack||{}),planId:'prep_pack',granted:(a.pack?.granted ?? 0)+p.credits,consumed:a.pack?.consumed ?? 0 };
  p.paymentId=payment.id;p.grantApplied=true;p.status='granted';p.fulfilledAt=now;
  ledger.push({ id:randomUUID(),userId:p.userId,grantId:p.id,event:'test_payment_granted',planId:'prep_pack',sourcePlanId:p.planId,credits:p.credits,createdAt:now });
  return { purchase:p,account:a,ledger };
}
