import { WebhookInbox,attachInbox } from './webhook-inbox.js';
import { paymentError } from './config.js';

/** Register under /v1. No hooks are added to interview or report routes. */
export async function testPaymentRoutes(app,{service,webOrigin,mode='test'}) {
  const windows=new Map();
  const limit=(request,kind,max)=>{
    const key=kind+':'+(request.user?.id||request.ip),now=Date.now();
    let value=windows.get(key);if(!value||value.until<=now) {value={count:0,until:now+60000};windows.set(key,value);}
    if(++value.count>max) throw paymentError('Too many Test purchase requests. Wait a minute and check again.',429);
    if(windows.size>4096) for(const [key,value]of windows) if(value.until<=now) windows.delete(key);
  };
  const auth=async(request,reply)=>{if(!request.user) return reply.code(401).send({error:'Sign in to view Test purchases.'});};
  const change=async(request,reply)=>{await auth(request,reply);if(reply.sent) return reply;if(request.headers.origin!==webOrigin) return reply.code(403).send({error:'Request origin is not allowed.'});};
  app.get('/payments/config',async request=>service.capabilities(request.user));
  app.post('/payments/orders',{preHandler:change},async request=>{limit(request,'create',10);return service.create(request.user,request.body);});
  app.post('/payments/orders/:id/verify',{preHandler:change},async request=>{limit(request,'verify',30);return service.verify(request.user,request.params.id,request.body);});
  app.get('/payments/orders/:id',{preHandler:auth},async request=>{limit(request,'status',40);return service.status(request.user,request.params.id);});
  // Encapsulation keeps the raw body parser off every other application route.
  await app.register(async webhook=>{
    webhook.removeAllContentTypeParsers();
    webhook.addContentTypeParser('application/json',{parseAs:'buffer',bodyLimit:64*1024},(_req,body,done)=>done(null,body));
    const cfg=service.config;
    let inbox,wake;
    if(cfg?.enabled && service.repository?.pool) {
      if(mode!==cfg.mode || !cfg.stagingId || (mode==='live' && !cfg.merchantId)) throw Error('Webhook scope mismatch.');
      inbox=new WebhookInbox(service.repository.pool,mode,JSON.stringify([cfg.stagingId,cfg.merchantId??null]));
      wake=attachInbox(webhook,service,inbox);
    }
    webhook.post('/payments/webhook/'+mode,async request=>{
      const result=await service.webhook(request.body,request.headers['x-razorpay-signature'],request.headers['x-razorpay-event-id'],inbox);
      if(result.queued) wake();
      return result;
    });
  });
}
