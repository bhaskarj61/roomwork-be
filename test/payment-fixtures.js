// Synthetic provider double. Never contacts Razorpay and contains no real credentials.
import { createHmac } from 'node:crypto';
import { readPaymentConfig } from '../src/payments/config.js';
import { applyPayment } from '../src/payments/state.js';
let serial=0;
export const userA={id:'payment-a',email:'a@example.test'}, userB={id:'payment-b',email:'b@example.test'};
export function fixtureConfig(extra={}) { return readPaymentConfig({ ROOMWORK_PAYMENTS_MODE:'test',NODE_ENV:'test',ROOMWORK_ENVIRONMENT:'staging',ROOMWORK_STAGING_PROJECT_ID:'isolated-fixture',ROOMWORK_PAYMENT_DATABASE_NAME:'roomwork_test_fixture',ROOMWORK_PAYMENT_DATABASE_ISOLATED:'true',AUTH_STORAGE:'postgres',PLAN_STORAGE:'postgres',READINESS_STORAGE:'postgres',ROOMWORK_STAGING_TESTER_EMAILS:'a@example.test,b@example.test',WEB_ORIGIN:'https://web.example.test',ROOMWORK_API_ORIGIN:'https://api.example.test',RAZORPAY_TEST_KEY_ID:'rzp_test_SYNTHETICONLY',RAZORPAY_TEST_KEY_SECRET:'synthetic-api-signature-fixture',RAZORPAY_TEST_WEBHOOK_SECRET:'synthetic-webhook-signature-fixture',...extra }); }
export const sign=(text,key)=>createHmac('sha256',key).update(text).digest('hex');
export class ProviderDouble {
  constructor() { this.orders=[];this.payments=[];this.refundRows=[];this.calls=[];this.number=++serial; }
  async createOrder(p) { this.calls.push('create');const order={id:'order_Synthetic'+this.number+''+(this.orders.length+1),amount:p.amount,currency:p.currency,receipt:p.receipt};this.orders.push(order);if(this.ambiguous) throw Error('Simulated lost create response');return structuredClone(order); }
  async findOrder(receipt) { this.calls.push('find');return this.orders.filter(x=>x.receipt===receipt); }
  async payment(id) { this.calls.push('payment');const p=this.payments.find(x=>x.id===id);if(!p)throw Error('Synthetic missing payment');return structuredClone(p); }
  async orderPayments(id) { this.calls.push('orderPayments');return this.payments.filter(x=>x.order_id===id).map(x=>structuredClone(x)); }
  async refunds(id) { this.calls.push('refunds');return this.refundRows.filter(x=>x.payment_id===id).map(x=>structuredClone(x)); }
  capture(p,extra={}) { const payment={id:'pay_Synthetic'+this.number+''+(this.payments.length+1),order_id:p.orderId,amount:p.amount,currency:'INR',captured:true,status:'captured',amount_refunded:0,...extra};this.payments.push(payment);return payment; }
  refund(p,payment,status='processed',amount=p.amount) { const r={id:'rfnd_Synthetic'+this.number+''+(this.refundRows.length+1),payment_id:payment.id,amount,currency:'INR',status};this.refundRows.push(r);if(status==='processed')payment.amount_refunded=amount;return r; }
}
export class MemoryPaymentDouble {
  constructor() { this.rows=new Map();this.accounts=new Map();this.events=new Map();this.ledger=[];this.reservations=[]; }
  async isGoogleUser() {return true;}
  async ensureIntent(p) {const old=[...this.rows.values()].find(x=>x.userId===p.userId&&x.idempotencyKey===p.idempotencyKey);if(old){if(old.planId!==p.planId)throw Object.assign(Error('token mismatch'),{statusCode:409});return{created:false,purchase:structuredClone(old)};}this.rows.set(p.id,structuredClone(p));return{created:true,purchase:structuredClone(p)};}
  async get(id,user) {const p=this.rows.get(id);return p&&(!user||p.userId===user)?structuredClone(p):null;}
  async byOrder(id) {return [...this.rows.values()].find(p=>p.orderId===id)||null;}
  async uncertain(id) {this.rows.get(id).status='creation_uncertain';}
  async bindOrder(id,orderId) {const p=this.rows.get(id);p.orderId=orderId;p.status='created';return structuredClone(p);}
  async event(id,kind,payment,digest) {let e=this.events.get(id);if(e&&(e.kind!==kind||e.payment_id!==payment||e.body_digest!==digest))throw Object.assign(Error('event mismatch'),{statusCode:409});if(!e){e={kind,payment_id:payment,body_digest:digest,processed:false};this.events.set(id,e);}return structuredClone(e);}
  async finishEvent(id) {this.events.get(id).processed=true;}
  async settle(id,payment,refunds) {const p=this.rows.get(id),account=this.accounts.get(p.userId)||{trialGranted:1,trialConsumed:0};const result=applyPayment(p,account,this.reservations.filter(r=>r.userId===p.userId),payment,refunds);this.rows.set(id,result.purchase);this.accounts.set(p.userId,result.account);this.ledger.push(...result.ledger);return structuredClone(result.purchase);}
}
export const callback=(p,pay,c)=>({razorpay_order_id:p.orderId,razorpay_payment_id:pay.id,razorpay_signature:sign(p.orderId+'|'+pay.id,c.keySecret)});
export const webhook=(kind,pay,c,id='evt_synthetic')=>{const body=Buffer.from(JSON.stringify({event:kind,payload:{payment:{entity:{id:pay.id}},notes:{userId:'attacker-is-not-authority'}}}));return[body,sign(body,c.webhookSecret),id];};
