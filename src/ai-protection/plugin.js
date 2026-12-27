import {AiProtection} from './store.js';
import {protectionError} from './config.js';
export async function installAiProtection(app,{pool,beta,planService,paymentService,sessions}){
 if(!beta.enabled)return null;
 const guard=new AiProtection(pool,{apiKey:process.env.OPENAI_API_KEY});
 // Recover persisted calls before admitting new work. Failure holds starts, not
 // payment reconciliation, saved report retrieval or already reserved reports.
 await guard.sweep({restart:true}).catch(()=>{});
 let sweeping=false;const timer=setInterval(async()=>{if(sweeping)return;sweeping=true;try{await guard.sweep();}catch{guard.healthy=false;}finally{sweeping=false;}},1000);timer.unref();app.addHook('onClose',async()=>{clearInterval(timer);guard.stopTimers();});
 app.addHook('preHandler',async(req,reply)=>{
  const path=req.url.split('?')[0],owner=req.user?.id;
  if(path.startsWith('/v1/payments/webhook/'))return;
  let kind,options;
  if(req.method==='POST'&&/^\/v1\/auth\/google(?:\/nonce)?$/.test(path)){kind='auth';options={account:30,network:300};}
  if(req.method==='POST'&&path==='/v1/sessions'){kind='start';options={account:12,network:240};if(typeof req.body?.startKey!=='string'||!/^[-a-zA-Z0-9_]{16,100}$/.test(req.body.startKey))throw protectionError('START_TOKEN_REQUIRED','Please refresh interview setup and try again.',400);}
  if(path==='/v1/audio/voice-sample'){kind='sample';options={account:20,network:300};}
  if(req.method==='POST'&&/^\/v1\/sessions\/[^/]+\/realtime-token$/.test(path)){kind='call';options={account:12,network:240};}
  if(req.method==='POST'&&(path==='/v1/reports'||/^\/v1\/sessions\/[^/]+\/report$/.test(path))){kind='report';options={account:20,network:300};}
  if(req.method==='POST'&&path==='/v1/payments/orders'){kind='order';options={account:10,network:240};}
  if(kind){req.aiOperationKind=kind;if(kind!=='auth'&&!owner)return reply.code(401).send({error:'Please sign in to continue.'});await guard.rate(owner,req.ip,kind,options);}
  if(owner&&req.method==='POST'&&path==='/v1/sessions'){
   const old=(await pool.query('SELECT response FROM ai_start_requests WHERE owner_id=$1 AND request_key=$2',[owner,req.body.startKey])).rows[0];
   if(old){const existing=sessions.get(old.response.id,owner);if(!existing)throw protectionError('SETUP_EXPIRED','This setup has expired. Please start a new interview.',410);return reply.send({...old.response,questions:existing.startResponse?.questions??old.response.questions});}
  }
  if(owner&&((req.method==='POST'&&(path==='/v1/reports'||/^\/v1\/sessions\/[^/]+\/(report|finish|complete)$/.test(path)))||(req.method==='DELETE'&&/^\/v1\/sessions\/[^/]+$/.test(path)))){
   const id=req.body?.sessionId??decodeURIComponent(path.split('/')[3]);
   // Failure to stop a call holds new work but never blocks saved-report recovery.
   await guard.closeSession(owner,id).catch(()=>{guard.healthy=false;});
  }
 });
 app.addHook('onResponse',async(req,reply)=>{if(req.aiOperationKind&&reply.statusCode>=400)await pool.query("INSERT INTO ai_operations(id,owner_id,kind,state) VALUES(gen_random_uuid()::text,$1,$2,'rejected')",[req.user?.id??null,req.aiOperationKind]).catch(()=>{});});
 const originalCapabilities=paymentService.capabilities.bind(paymentService);
 paymentService.capabilities=async user=>{const result=await originalCapabilities(user);if(!result.enabled)return result;let deliverable=false;try{deliverable=await guard.saleCapacity();}catch{}return {...result,paused:result.paused||!deliverable};};
 // Atomic sale hold and insertion under the same lock used by interview admission.
 if(paymentService.config?.mode==='live'){
  const repository=paymentService.repository,originalEnsure=repository.ensureIntent.bind(repository);
  repository.ensureIntent=async intent=>{
   const old=await repository.pool.query('SELECT data FROM live_payment_purchases WHERE user_id=$1 AND idempotency_key=$2 AND staging_id=$3',[intent.userId,intent.idempotencyKey,repository.stagingId]);
   if(old.rowCount)return originalEnsure(intent);
   return guard.transaction(async client=>{
    const again=await client.query('SELECT data FROM live_payment_purchases WHERE user_id=$1 AND idempotency_key=$2 AND staging_id=$3',[intent.userId,intent.idempotencyKey,repository.stagingId]);
    if(again.rowCount){if(again.rows[0].data.planId!==intent.planId)throw protectionError('PURCHASE_IDENTITY','This purchase token is already associated with a different offer.',409);return {created:false,purchase:again.rows[0].data};}
    if(!await guard.saleCapacity(client))throw protectionError('DELIVERY_UNAVAILABLE','Purchases are temporarily unavailable. Please try again shortly.');
    const r=await client.query('INSERT INTO live_payment_purchases(id,user_id,idempotency_key,receipt,staging_id,data) VALUES($1,$2,$3,$4,$5,$6) RETURNING data',[intent.id,intent.userId,intent.idempotencyKey,intent.receipt,repository.stagingId,JSON.stringify(intent)]);return {created:true,purchase:r.rows[0].data};
   });
  };
 }
 return guard;
}
