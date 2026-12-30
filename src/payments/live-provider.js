import Razorpay from 'razorpay';import {paymentError} from './config.js';
/** A separately gated SDK client. No capture or refund initiation methods. */
export class RazorpayLiveProvider {
 constructor(config,client){if(!config.enabled||config.mode!=='live'||!config.keyId.startsWith('rzp_live_'))throw paymentError('Live provider disabled.',503);this.config=config;this.client=client??new Razorpay({key_id:config.keyId,key_secret:config.keySecret});if(this.client.api?.rq) this.client.api.rq.defaults.timeout=10000; if(this.client.api?.rq)this.client.api.rq.defaults.maxRedirects=0;}
 async createOrder(p){return this.client.orders.create({amount:p.amount,currency:'INR',receipt:p.receipt,notes:{mode:'live',product:'InterviewKite',merchant:this.config.merchantId}});}
 async findOrder(receipt){const r=await this.client.orders.all({receipt,count:100});return(r.items||[]).filter(o=>o.receipt===receipt);}
 order(id){if(!/^order_[A-Za-z0-9]{1,100}$/.test(id))throw paymentError('Invalid order identifier.');return this.client.orders.fetch(id);}
 orderPaymentCollection(id){if(!/^order_[A-Za-z0-9]{1,100}$/.test(id))throw paymentError('Invalid order identifier.');return this.client.orders.fetchPayments(id);}
 payment(id){if(!/^pay_[A-Za-z0-9]{1,100}$/.test(id))throw paymentError('Invalid payment identifier.');return this.client.payments.fetch(id);}
 async orderPayments(id){if(!/^order_[A-Za-z0-9]{1,100}$/.test(id))throw paymentError('Invalid order identifier.');const r=await this.client.orders.fetchPayments(id);if(!Array.isArray(r.items)||r.items.length>100)throw paymentError('Order needs review.',409);return r.items;}
 async refunds(id){if(!/^pay_[A-Za-z0-9]{1,100}$/.test(id))throw paymentError('Invalid payment identifier.');const rows=[];for(let page=0;page<10;page++){const r=await this.client.payments.fetchMultipleRefund(id,{count:100,skip:page*100});if(!Array.isArray(r.items))throw paymentError('Refunds unavailable.',503);rows.push(...r.items);if(r.items.length<100)return rows;}throw paymentError('Refund history needs review.',409);}
}
