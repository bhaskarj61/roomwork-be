import {randomUUID} from 'node:crypto';import {TestPaymentService} from './service.js';import {paymentError} from './config.js';import {newIntent,validateProviderOrder} from './state.js';
import {AbandonedCheckoutReconciler} from './abandoned-checkout.js';
// Reuses only idempotent settlement/reconciliation, not the Test provider or tables.
export class LivePaymentService extends TestPaymentService {
 async allowed(user){return Boolean(this.config.enabled&&user?.id&&(this.config.publicAccess||this.config.testers.includes(user.email?.toLowerCase()))&&await this.repository.isGoogleUser(user.id));}
 async requireTester(user){if(!user?.id)throw paymentError('Sign in to view purchases.',401);if(!await this.allowed(user))throw paymentError('Checkout is not available for this account.',403);}
 async capabilities(user){const c=await super.capabilities(user);return {...c,mode:c.enabled?'live':'off'};}
 public(p){return {...super.public(p),test:false,mode:'live',...(p.status==='abandoned'?{final:true,abandoned:true,keyId:null,message:'This unpaid checkout has expired. Check its status before starting a new checkout.'}:{})};}
 async status(user,id){
  const result=await super.status(user,id);
  // A saved expiry marker never authorizes a replacement checkout by itself.
  if(result.status==='abandoned'){
   try{await new AbandonedCheckoutReconciler(this.repository.pool,this.config,this.provider).inspect(id);}
   catch(error){
    const latest=await this.repository.get(id,user.id);
    if(latest&&latest.status!=='abandoned')return this.public(latest);
    throw error;
   }
  }
  return result;
 }
 async create(user,{planId,idempotencyKey,saveProgress}={}){
  await this.requireTester(user);if(saveProgress!==true)throw paymentError('Select saving your feedback and up to two selected answer excerpts before purchasing. No order was created.',409);
  if(await this.ordersPaused())throw paymentError('New purchases are paused. Existing purchases can still be checked.',503);
  const offer=this.config.offers.find(o=>o.id===planId&&o.id==='starter');if(!offer)throw paymentError('This offer is unavailable.');
  if(typeof idempotencyKey!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey))throw paymentError('A valid purchase token is required.');
  const intent={...newIntent(user.id,offer,idempotencyKey,this.config.stagingId),receipt:'iklive_'+randomUUID().replaceAll('-',''),mode:'live',saveProgress:true,merchantId:this.config.merchantId};
  const {created,purchase}=await this.repository.ensureIntent(intent);if(!created)return this.public(await this.recoverCreation(purchase));
  try{const order=await this.provider.createOrder(purchase);validateProviderOrder(order,purchase);return this.public(await this.repository.bindOrder(purchase.id,order.id));}catch{await this.repository.uncertain(purchase.id);return this.public(await this.repository.get(purchase.id,user.id));}
 }
 async confirm(p,payment,event){if(p.mode!=='live'||p.merchantId!==this.config.merchantId||p.saveProgress!==true||p.planId!=='starter'||p.amount!==9900||p.credits!==1||p.durationSeconds!==900)throw paymentError('Purchase identity mismatch.',409);return super.confirm(p,payment,event);}
 async webhook(raw,signature,eventId,inbox){
  // The inherited path verifies the raw signature before parsing. Reject a
  // different merchant before a durable event can be acknowledged.
  const {validSignature}=await import('./provider.js');
  if(!Buffer.isBuffer(raw)||!validSignature(raw,signature,this.config.webhookSecret))throw paymentError('Invalid webhook signature.');
  let event;try{event=JSON.parse(raw.toString('utf8'));}catch{throw paymentError('Unreadable webhook.');}
  if(event?.account_id!==this.config.merchantId)throw paymentError('Webhook merchant mismatch.',409);
  return super.webhook(raw,signature,eventId,inbox);
 }
}
