// Bounded, best-effort metadata sink. Never awaited by an interview handler.
export const browserKinds = new Set(['preparation_opened','authentication_completed','microphone_granted','microphone_denied','speaker_failed','audio_setup_completed','start_requested','realtime_connected','first_audio_playing','candidate_speech','first_answer','connection_interrupted','connection_failed','reconnect_attempted','reconnect_succeeded','user_ended','timed_out','page_departed','report_displayed']);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function validateReliability(b,now=Date.now()){
 if(!b||Object.keys(b).some(k=>!['setup','session','kind','at'].includes(k))||!uuid(b.setup)||b.session!=null&&(!uuid(b.session))||!browserKinds.has(b.kind)||!Number.isInteger(b.at)||b.at>now+60000||b.at<now-3600000)throw Object.assign(new Error('Invalid reliability metadata.'),{statusCode:400});return b;
}
export class ReliabilityStore {
 constructor(pool){this.pool=pool;this.queue=[];this.busy=false;this.cleanup=0;}
 enqueue(owner,event){if(!this.pool||!owner||this.queue.length>=64)return;this.queue.push({owner,...event});if(!this.busy){this.busy=true;setImmediate(()=>this.drain());}}
 async drain(){const batch=this.queue.splice(0,16);let c;try{c=await this.pool.connect();await c.query('BEGIN');await c.query("SET LOCAL statement_timeout='350ms'");await c.query("SET LOCAL lock_timeout='50ms'");for(const e of batch){
  // Browser session IDs are accepted only for this authenticated reservation owner.
  if(e.session&&!(await c.query('SELECT 1 FROM credit_reservations WHERE session_id=$1 AND user_id=$2',[e.session,e.owner])).rowCount)continue;
  const scope=e.session?'session:'+e.session:'setup:'+e.setup;
  await c.query('INSERT INTO interview_reliability(owner_id,scope,session_id,kind,occurred_at,source) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[e.owner,scope,e.session??null,e.kind,new Date(e.at),e.source??'browser']);
 }if(Date.now()>this.cleanup){await c.query("DELETE FROM interview_reliability WHERE (owner_id,scope,kind) IN (SELECT owner_id,scope,kind FROM interview_reliability WHERE received_at<now()-interval '30 days' LIMIT 100)");this.cleanup=Date.now()+3600000;}await c.query('COMMIT');}catch{await c?.query('ROLLBACK').catch(()=>{});/* Monitoring failure never changes an interview or its credit. */}finally{c?.release();if(this.queue.length)setImmediate(()=>this.drain());else this.busy=false;}}
}
export async function installReliability(app,{pool,origin}){
 const store=new ReliabilityStore(pool),rate=new Map();
 app.post('/v1/reliability/events',{bodyLimit:512,preHandler:async(req,reply)=>{reply.header('Cache-Control','no-store');if(!req.user)return reply.code(401).send({error:'Sign in required.'});if(req.headers.origin!==origin||Object.keys(req.query||{}).length)return reply.code(403).send({error:'Invalid origin.'});const now=Date.now(),p=rate.get(req.user.id);if(p&&now-p.at<60000){if(++p.n>80)return reply.code(429).send({error:'Please wait.'});}else{if(rate.size>2000)rate.clear();rate.set(req.user.id,{at:now,n:1});}}},(req,reply)=>{const b=validateReliability(req.body);store.enqueue(req.user.id,b);return reply.code(202).send({queued:true});});
 app.addHook('preHandler',(req,reply,done)=>{if(req.user&&req.method==='POST'&&req.routeOptions.url==='/v1/reports'&&typeof req.body?.sessionId==='string')store.enqueue(req.user.id,{session:req.body.sessionId,kind:'report_requested',at:Date.now(),source:'service'});done();});
 // Only response metadata is observed. No transcripts/SDP/resume/answers are read.
 app.addHook('onSend',(req,reply,payload,done)=>{
  const route=req.routeOptions.url||'',at=Date.now(),owner=req.user?.id;
  if(owner&&req.method==='POST'&&route==='/v1/sessions'&&reply.statusCode<300){try{const id=JSON.parse(payload).id;if(id)store.enqueue(owner,{session:id,kind:'session_created',at,source:'service'});}catch{}}
  if(owner&&req.method==='POST'&&route==='/v1/reports'){
   const id=req.body?.sessionId;if(typeof id==='string'){
    if(reply.statusCode<300)store.enqueue(owner,{session:id,kind:'report_generated',at,source:'service'});
   }
  }done(null,payload);
 });return store;
}
