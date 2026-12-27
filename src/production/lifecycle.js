import {randomUUID} from 'node:crypto';
import {SavedReportSettlement} from '../application/saved-report-settlement.js';
import {ReportCompletion} from '../application/report-completion.js';
const fail=(message,statusCode=403)=>Object.assign(new Error(message),{statusCode});
/** Production-only work at start/token and terminal boundaries. No speech/turn hooks. */
export class ProductionLifecycle {
 constructor({pool,plans,ready,sessions,beta,aiProtection}){Object.assign(this,{pool,plans,ready,sessions,beta,aiProtection});this.aiProtection=aiProtection;this.worker=randomUUID();}
 async startsOpen(){return this.beta.startsApproved&&(await this.pool.query('SELECT new_starts FROM production_beta_control WHERE singleton=true')).rows[0]?.new_starts===true;}
 async reserve(owner,id){
  const session=this.sessions.get(id,owner);
  if(session?.betaSaveConsent!==true)throw fail('Saving feedback must be explicitly selected before starting.');
  return this.plans.atomicSavedReport(this.ready,owner,async(plans)=>{
   // Share-lock the stop switch until reservation + lifecycle metadata commit together.
   const control=await plans.client.query('SELECT new_starts FROM production_beta_control WHERE singleton=true FOR SHARE');
   if(!this.beta.startsApproved||control.rows[0]?.new_starts!==true)throw fail('New interviews are paused. Your saved reports remain available.',503);
   if(this.aiProtection){const prior=(await plans.client.query('SELECT response FROM ai_start_requests WHERE owner_id=$1 AND request_key=$2',[owner,session.startKey])).rows[0];if(prior){const existing=this.sessions.get(prior.response.id,owner);if(!existing)throw fail('This setup has expired. Please start a new interview.',410);return {reusedResponse:{...prior.response,questions:existing.startResponse?.questions??prior.response.questions}};}}
   const state=await plans.getState(owner);if(!['free_trial','prep_pack'].includes(state.planId)||state.availableInterviews<1)return null;
   const r=await plans.reserveTrial(owner,id);if(!r)return null;
   await plans.client.query(`INSERT INTO production_interview_lifecycle(session_id,owner_id,role,level,save_progress,max_duration_seconds,created_at,expires_at,worker_id) VALUES ($1,$2,$3,$4,true,$8,$5,$6,$7)`,[id,owner,session.role,session.level,session.createdAt,r.expiresAt,this.worker,state.maxDurationSeconds]);
   if(this.aiProtection){await this.aiProtection.admit(plans.client,owner,id,state.planId==='free_trial'?'free':'paid');await plans.client.query('INSERT INTO ai_start_requests(owner_id,request_key,session_id,response) VALUES($1,$2,$3,$4)',[owner,session.startKey,id,JSON.stringify({...session.startResponse,questions:[],phase1A:false,phase1C:false,planId:r.planId,maxDurationSeconds:state.maxDurationSeconds})]);}
   return r;
  });
 }
 async recover(){
  const saved=new SavedReportSettlement(this.plans,this.ready),completion=new ReportCompletion(this.plans,this.ready,saved);
  const rows=(await this.pool.query("SELECT * FROM production_interview_lifecycle WHERE state IN ('active','interrupted')")).rows;
  for(const row of rows){
   await saved.account(row.owner_id);
   const [r]=await this.plans.savedReservations(row.owner_id,row.session_id);
   // On a single-instance restart the old evaluator cannot still be running.
   // Never abandon an already consumed report or a durable saved-result recovery.
   if(row.worker_id!==this.worker&&r?.reportCompletion?.state==='pending'&&r.status==='reserved'&&!await this.ready.savedReport(row.owner_id,row.session_id)&&!await this.ready.pendingSavedReport(row.owner_id,row.session_id))await completion.fail(row.owner_id,row.session_id,r.reportCompletion.token,'WORKER_RESTART');
   await this.plans.getState(row.owner_id);await this.sync(row.owner_id,row.session_id,true);
  }
 }
 async sync(owner,id,interrupted=false){
  const [r]=await this.plans.savedReservations(owner,id);if(!r)return;
  const state=r.status==='consumed'?'completed':r.status==='released'?'released':interrupted?'interrupted':null;
  if(state)await this.pool.query('UPDATE production_interview_lifecycle SET state=$3 WHERE owner_id=$1 AND session_id=$2',[owner,id,state]);
 }
 async terminalSession(owner,id){
  if(this.sessions.get(id,owner))return;
  const row=(await this.pool.query('SELECT * FROM production_interview_lifecycle WHERE owner_id=$1 AND session_id=$2',[owner,id])).rows[0];
  const [r]=await this.plans.savedReservations(owner,id);
  if(!row||!r||r.status!=='reserved'||Date.parse(r.expiresAt)<=Date.now()||r.reportCompletion)return;
  // Only the terminal report/review may resume. A live call is never restored.
  this.sessions.restoreTerminalMetadata({id,owner,role:row.role,level:row.level,createdAt:row.created_at.toISOString()});
 }
 async drain(){
  const r=await this.pool.query(`SELECT count(*) FILTER (WHERE l.state='active' AND r.data->>'status'='reserved' AND (r.data->>'expiresAt')::timestamptz>now())::int AS active,
   count(*) FILTER (WHERE r.data->'reportCompletion'->>'state'='pending')::int AS pending
   FROM production_interview_lifecycle l JOIN credit_reservations r ON r.session_id=l.session_id`);
  return {...r.rows[0],newStarts:await this.startsOpen()};
 }
}
export async function installProductionLifecycle(app,{pool,plans,ready,sessions,planService,beta,aiProtection}){
 if(!beta.enabled)return null;
 const lifecycle=new ProductionLifecycle({pool,plans,ready,sessions,beta,aiProtection});
 await lifecycle.recover();planService.reserveTrial=(owner,id)=>lifecycle.reserve(owner,id);
 app.addHook('preHandler',async(req,reply)=>{
  const path=req.url.split('?')[0];
  if(/^\/v1\/(learning|preparations)(\/|$)/.test(path)||/^\/v1\/readiness\/(tasks|target)(\/|$)/.test(path)||/^\/v1\/sessions\/[^/]+\/screen$/.test(path))return reply.code(404).send({error:'Not found.'});
  if(req.method==='POST'&&path==='/v1/sessions'){
   if(!req.user)return reply.code(401).send({error:'Sign in to start your interview.'});
   if(req.body?.saveProgress!==true)return reply.code(403).send({code:'SAVE_CONSENT_REQUIRED',error:'This release requires saved feedback to protect recovery and your allowance. It saves the report and up to two selected answer excerpts. Select saving to continue, or leave setup without using a credit.'});
   if(req.body.focusArea||req.body.interviewContext&&req.body.interviewContext!=='general')return reply.code(400).send({error:'This beta provides the general technical interview only.'});
   if(!['Early career · 0–2 years','Mid-level · 3–5 years','Senior · 6+ years'].includes(req.body.level))return reply.code(400).send({error:'Choose an experience level.'});
   if(!await lifecycle.startsOpen())return reply.code(503).send({error:'New interviews are paused. Your saved reports remain available.'});
   // Captured only for this synchronous creation; attached below to the created session.
   req.betaSaveConsent=true;
  }
  if(req.method==='POST'&&/^\/v1\/sessions\/[^/]+\/realtime-token$/.test(path)){
   const id=decodeURIComponent(path.split('/')[3]);const s=sessions.get(id,req.user?.id);
   if(!s||s.betaSaveConsent!==true||s.saveProgress!==true)return reply.code(403).send({error:'A new consented interview is required. Saved reports remain available.'});
   const row=(await pool.query('SELECT session_id FROM production_interview_lifecycle WHERE owner_id=$1 AND session_id=$2 AND save_progress=true AND state=\'active\'',[req.user.id,id])).rows[0];
   if(!row)return reply.code(403).send({error:'This interview could not be confirmed.'});
  }
  if(req.user&&req.method==='POST'&&(path==='/v1/reports'||/^\/v1\/sessions\/[^/]+\/(report|transcript-review)$/.test(path)))await lifecycle.terminalSession(req.user.id,req.body?.sessionId??decodeURIComponent(path.split('/')[3]));
 });
 // Capture validated consent on creation, before the existing reservation call.
 const create=sessions.create.bind(sessions);sessions.create=details=>{const s=create(details);s.betaSaveConsent=true;return s;};
 app.addHook('onSend',async(req,reply,payload)=>{
  const path=req.url.split('?')[0];
  if(req.user&&req.method==='POST'&&(path==='/v1/reports'||/^\/v1\/sessions\/[^/]+\/report$/.test(path)))await lifecycle.sync(req.user.id,req.body?.sessionId??decodeURIComponent(path.split('/')[3]));
  return payload;
 });
 return lifecycle;
}
