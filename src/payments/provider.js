import {validateWebhookSignature,validatePaymentVerification} from 'razorpay/dist/utils/razorpay-utils.js';
import { paymentError } from './config.js';

const providerId = (id, prefix) => {
  if (typeof id !== 'string' || !new RegExp(`^${prefix}_[A-Za-z0-9]{1,100}$`).test(id)) throw paymentError('Invalid provider identifier.');
  return id;
};
export function validSignature(message, signature, secret) {
 if(typeof signature!=='string'||!/^[a-f0-9]{64}$/i.test(signature)||!secret)return false;
 try{return validateWebhookSignature(message,signature,secret);}catch{return false;}
}
export function validCheckoutSignature(orderId,paymentId,signature,secret){
 if(typeof signature!=='string'||!/^[a-f0-9]{64}$/i.test(signature)||!secret)return false;
 try{return validatePaymentVerification({order_id:orderId,payment_id:paymentId},signature,secret);}catch{return false;}
}

/** Fixed Razorpay HTTPS origin; no caller-controlled URL, credentials or payload logging. */
export class RazorpayTestProvider {
  constructor(config, fetchImpl = fetch) { this.config=config; this.fetch=fetchImpl; }
  async request(path, body) {
    if (!this.config.enabled || this.config.mode !== 'test' || !this.config.keyId.startsWith('rzp_test_')) throw paymentError('Test purchases are disabled.',503);
    let response;
    try {
      response = await this.fetch('https://api.razorpay.com/v1' + path, {
        method:body ? 'POST':'GET', redirect:'error', signal:AbortSignal.timeout(10000),
        headers:{ Authorization:'Basic '+Buffer.from(this.config.keyId+':'+this.config.keySecret).toString('base64'), 'Content-Type':'application/json' },
        ...(body ? { body:JSON.stringify(body) } : {}),
      });
    } catch { throw paymentError('The Test payment provider is unavailable. Check this purchase before trying again.',503); }
    if (!response.ok) throw paymentError('The Test payment provider could not confirm this request. Check the purchase status.',503);
    try { return await response.json(); } catch { throw paymentError('The Test payment provider returned an unreadable response.',503); }
  }
  createOrder(purchase) { return this.request('/orders',{ amount:purchase.amount,currency:'INR',receipt:purchase.receipt }); }
  async findOrder(receipt) { const r=await this.request('/orders?receipt='+encodeURIComponent(receipt)+'&count=100');return (r.items || []).filter(x=>x.receipt===receipt); }
  payment(id) { return this.request('/payments/'+providerId(id,'pay')); }
  async orderPayments(id) { const r=await this.request('/orders/'+providerId(id,'order')+'/payments'); if (!Array.isArray(r.items) || r.items.length>100) throw paymentError('Test order needs manual reconciliation.',409);return r.items; }
  async refunds(paymentId) {
    const refunds=[];
    for (let page=0;page<10;page++) {
      const r=await this.request('/payments/'+providerId(paymentId,'pay')+'/refunds?count=100&skip='+(page*100));
      if (!Array.isArray(r.items)) throw paymentError('Test refunds could not be confirmed.',503);
      refunds.push(...r.items);if (r.items.length<100) return refunds;
    }
    throw paymentError('Test refund history requires manual reconciliation.',409);
  }
}
