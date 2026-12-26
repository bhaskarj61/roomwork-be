import { createHash } from 'node:crypto';
import { paymentError } from './config.js';
import { newIntent, validateProviderOrder, validateProviderPayment } from './state.js';
import { validSignature,validCheckoutSignature } from './provider.js';

const supportedEvents=new Set(['payment.captured','payment.failed','refund.created','refund.processed','refund.failed']);
export class TestPaymentService {
  constructor(config, repository, provider) { this.config=config;this.repository=repository;this.provider=provider; }
  async allowed(user) { return Boolean(this.config.enabled && user?.id && this.config.testers.includes(user.email?.toLowerCase()) && await this.repository.isGoogleUser(user.id)); }
  async requireTester(user) { if (!user?.id) throw paymentError('Sign in to view Test purchases.',401);if (!await this.allowed(user)) throw paymentError('Test purchases are not available for this account.',403); }
  async ordersPaused() { return this.config.paused || Boolean(await this.repository?.ordersPaused?.()); }
  async capabilities(user) { const enabled=await this.allowed(user);return { enabled,paused:enabled ? await this.ordersPaused() : true,mode:enabled?'test':'off',offers:enabled?this.config.offers:[] }; }
  public(p) { return { id:p.id,orderId:p.orderId,keyId:p.orderId?this.config.keyId:null,amount:p.amount,currency:p.currency,planId:p.planId,status:p.status,final:['granted','refunded'].includes(p.status),granted:p.status==='granted' && p.grantApplied===true, ...(p.status==='manual_review'?{message:p.reviewReason}:{}), test:true }; }
  async owner(user,id) { await this.requireTester(user);if(typeof id!=='string'||id.length>100) throw paymentError('Test purchase not found.',404);const p=await this.repository.get(id,user.id);if(!p) throw paymentError('Test purchase not found.',404);return p; }
  async recoverCreation(p) {
    if (p.orderId) return p;
    // Never repeat an ambiguous POST. Find the unique receipt on the Test account.
    if (p.status==='creating' && Date.now()-Date.parse(p.createdAt)<20000) return p;
    const found=await this.provider.findOrder(p.receipt);
    if(found.length!==1) return p;
    validateProviderOrder(found[0],p);return this.repository.bindOrder(p.id,found[0].id);
  }
  async create(user,{planId,idempotencyKey,saveProgress}={}) {
    await this.requireTester(user);
    if(saveProgress!==true)throw paymentError('Select saving your feedback and up to two selected answer excerpts before purchasing. No order was created.',409);
    if(await this.ordersPaused()) throw paymentError('New Test purchases are paused. Existing purchases can still be checked.',503);
    const offer=this.config.offers.find(p=>p.id===planId);
    if(!offer) throw paymentError('This Test offer is unavailable.');
    if(typeof idempotencyKey!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) throw paymentError('A valid purchase token is required.');
    const {created,purchase}=await this.repository.ensureIntent(newIntent(user.id,offer,idempotencyKey,this.config.stagingId));
    if(!created) return this.public(await this.recoverCreation(purchase));
    try { const order=await this.provider.createOrder(purchase);validateProviderOrder(order,purchase);return this.public(await this.repository.bindOrder(purchase.id,order.id)); }
    catch { await this.repository.uncertain(purchase.id);return this.public(await this.repository.get(purchase.id,user.id)); }
  }
  async confirm(p,payment,event) {
    validateProviderPayment(payment,p);
    const refunds=await this.provider.refunds(payment.id);
    // The event can arrive before the payment or the specific refund is readable.
    // A stale fetch must not grant, reverse or permanently complete that event.
    if(event?.kind.startsWith('refund.')) {
      const refund=event.refund_id ? refunds.find(r=>r.id===event.refund_id) : refunds.length===1?refunds[0]:null;
      if(!refund || refund.payment_id!==payment.id ||
        (event.kind==='refund.processed' && refund.status!=='processed') ||
        (event.kind==='refund.failed' && refund.status!=='failed')) {
        throw paymentError('Waiting for the matching refund.',503);
      }
    }
    if(event && (payment.status==='refunded'||payment.amount_refunded>0) &&
       !refunds.some(r=>r.payment_id===payment.id && r.status==='processed')) {
      throw paymentError('Waiting for the refund details.',503);
    }
    return this.repository.settle(p.id,payment,refunds);
  }
  async verify(user,id,body={}) {
    const p=await this.owner(user,id);
    if(!p.orderId || body.razorpay_order_id!==p.orderId || !/^pay_[A-Za-z0-9]{1,100}$/.test(body.razorpay_payment_id||'') || !validCheckoutSignature(p.orderId,body.razorpay_payment_id,body.razorpay_signature,this.config.keySecret)) throw paymentError('Test payment signature or order did not match.',400);
    const payment=await this.provider.payment(body.razorpay_payment_id);
    return this.public(await this.confirm(p,payment));
  }
  async status(user,id) {
    let p=await this.owner(user,id);
    if(!p.orderId) { p=await this.recoverCreation(p);if(!p.orderId) return this.public(p); }
    if(p.refundedAt) return this.public(p);
    const payments=p.paymentId ? [await this.provider.payment(p.paymentId)] : await this.provider.orderPayments(p.orderId);
    if(payments.length>10) throw paymentError('Test purchase requires manual reconciliation.',409);
    const relevant=payments.find(x=>x.status==='captured'||x.status==='refunded') ?? payments.find(x=>x.status==='authorized') ?? payments[0];
    if(relevant) p=await this.confirm(p,relevant);
    return this.public(p);
  }
  async webhook(rawBody,signature,eventId,inbox) {
    if(!this.config.enabled) throw paymentError('Test webhooks are disabled.',503);
    if(!Buffer.isBuffer(rawBody) || !validSignature(rawBody,signature,this.config.webhookSecret)) throw paymentError('Invalid Test webhook signature.',400);
    if(typeof eventId!=='string' || !/^[A-Za-z0-9_-]{1,150}$/.test(eventId)) throw paymentError('Webhook event identifier is missing.',400);
    let event;try { event=JSON.parse(rawBody.toString('utf8')); } catch { throw paymentError('Unreadable webhook.',400); }
    if(!event || typeof event.event!=='string') throw paymentError('Unreadable webhook.',400);
    if(!supportedEvents.has(event.event)) return { received:true,ignored:true };
    const paymentId=event.payload?.payment?.entity?.id ?? event.payload?.refund?.entity?.payment_id;
    if(typeof paymentId!=='string'||!/^pay_[A-Za-z0-9]{1,100}$/.test(paymentId)) throw paymentError('Webhook payment identifier is missing.',400);
    const refund=event.payload?.refund?.entity;
    if (event.event.startsWith('refund.') && (inbox || refund)) {
      if(typeof refund?.id!=='string'||!/^rfnd_[A-Za-z0-9]{1,100}$/.test(refund.id) || refund?.payment_id!==paymentId) {
        throw paymentError('Webhook refund identity mismatch.',400);
      }
    }
    const item={event_id:eventId,kind:event.event,payment_id:paymentId,
      refund_id:event.event.startsWith('refund.')?refund?.id??null:null,body_digest:createHash('sha256').update(rawBody).digest('hex')};
    if(inbox) {
      const row=await inbox.accept(item);
      if(row.processed) return {received:true,duplicate:true};
      if(!row.next_attempt_at) throw paymentError('Webhook requires manual review.',503);
      return {received:true,queued:true};
    }
    // Also support direct, synchronous callers and the in-memory test double.
    const remembered=await this.repository.event(eventId,item.kind,paymentId,item.body_digest);
    if(remembered.processed) return {received:true,duplicate:true};
    await this.reconcileEvent(item);
    await this.repository.finishEvent(eventId);
    return {received:true};
  }
  async reconcileEvent(item) {
    const payment=await this.provider.payment(item.payment_id);
    if(!payment || payment.id!==item.payment_id) throw paymentError('Payment identity mismatch.',409);
    const p=await this.repository.byOrder(payment.order_id);
    if(!p) throw paymentError('Waiting for order binding.',503);
    if(p.paymentId && p.paymentId!==payment.id && payment.status==='failed' && item.kind==='payment.failed') return;
    if(item.kind==='payment.captured' && !(payment.status==='captured' && payment.captured===true)
        && payment.status!=='refunded') throw paymentError('Waiting for capture.',503);
    if(item.kind==='payment.failed' && !['failed','captured','refunded'].includes(payment.status))
      throw paymentError('Waiting for a final attempt status.',503);
    await this.confirm(p,payment,item);
  }
}
