// Disposable subprocess harness. No env file or provider credentials are loaded.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import Fastify from 'fastify';
process.env.OPENAI_API_KEY='synthetic-network-disabled';
const {interviewRoutes}=await import('../src/routes/interviews.js');
const {readinessRoutes}=await import('../src/routes/readiness.js');
const {planRoutes}=await import('../src/routes/plans.js');
const {InterviewService}=await import('../src/application/interview-service.js');
const {MemorySessionRepository}=await import('../src/infrastructure/memory-session-repository.js');
const {PlanService}=await import('../src/application/plan-service.js');
const {LocalPlanRepository}=await import('../src/infrastructure/local-plan-repository.js');
const {LocalReadinessRepository}=await import('../src/infrastructure/local-readiness-repository.js');
const dir=process.env.RECOVERY_DIR,operation=process.env.RECOVERY_OPERATION;
let pool;
let plans,readiness;
if(process.env.RECOVERY_ADAPTER==='postgres'){
 const {default:pg}=await import('pg');
 const schema=process.env.RECOVERY_SCHEMA;if(!/^recovery_test_[a-f0-9]+$/.test(schema))throw Error('Disposable schema required');
 pool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`});
 const {PostgresPlanRepository}=await import('../src/infrastructure/postgres-plan-repository.js');
 const {PostgresReadinessRepository}=await import('../src/infrastructure/postgres-readiness-repository.js');
 plans=new PostgresPlanRepository(pool);readiness=new PostgresReadinessRepository(pool);
}else{plans=new LocalPlanRepository(join(dir,'plans.json'));readiness=new LocalReadinessRepository(join(dir,'readiness.json'));}
const app=Fastify();app.decorateRequest('user',null);app.addHook('onRequest',async req=>{req.user={id:req.headers['x-owner']??'synthetic-owner'};});
const service=new PlanService(plans);
await app.register(interviewRoutes,{service:new InterviewService(new MemorySessionRepository()),requireAuth:async()=>{},planService:service,readinessRepository:readiness,phase1A:true});
await app.register(readinessRoutes,{repository:readiness,requireAuth:async()=>{}});
await app.register(planRoutes,{service,requireAuth:async()=>{}});
let modelCalls=0,unblock,started;const gate=new Promise(r=>unblock=r),began=new Promise(r=>started=r);
globalThis.fetch=async(url,options)=>{
 if(String(url).endsWith('/client_secrets'))return Response.json({value:'synthetic'});
 if(!String(url).endsWith('/responses'))throw Error('External network blocked');
 modelCalls++;await writeFile(join(dir,'model-calls.json'),JSON.stringify({modelCalls}));if(['late-worker','dispute-during-generation'].includes(operation)){started();await gate;}
 const transcript=JSON.parse(JSON.parse(options.body).input[0].content[0].text),a=transcript.filter(t=>t.speaker==='You').at(-1);
 return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({sessionSummary:'Synthetic report.',evidenceLevel:'limited',skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null,evidenceTurnIds:[],evidence:'Not assessed',nextStep:'Explain verification.'}])),strengths:[],focusAreas:[],answerFeedback:[{turnId:a.id,excerpt:a.text,correction:'Explain how you verified the fallback.',improvedAnswer:'',nextExercise:'Which test verifies the fallback?'}],topicCoverage:[],nextPractice:'Describe the expected result.'})}]}]});
};
const post=async(url,payload={})=>app.inject({method:'POST',url,payload});
if(operation!=='recover'){
 const beforeAllowance=await plans.getState('synthetic-owner');
 if(operation==='previous-history'){const previous={projectScreen:{role:'frontend-engineer',level:'senior',empty:false,inputId:'old',quote:'Previous synthetic answer',topic:'previous',demonstrated:'Previous evidence',needed:'Previous gap',nextQuestion:'Previous practice',hint:'Previous hint'},skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null}])),topicCoverage:[]};await readiness.save('synthetic-owner',{id:'prior-history',role:'frontend-engineer',level:'senior'},previous,'synthetic');await readiness.task('synthetic-owner','prior-history:project-screen',{completed:true});}
 const s=(await post('/sessions',{role:'frontend-engineer',level:'senior',saveProgress:operation!=='private-loss'})).json();
 await writeFile(join(dir,'session.json'),JSON.stringify({id:s.id,beforeAllowance}));
 await post(`/sessions/${s.id}/realtime-token`);
 const opening=(await post(`/sessions/${s.id}/screen`,{operation:'open'})).json().approval;
 await post(`/sessions/${s.id}/screen`,{operation:'delivered',questionId:opening.questionId,revision:opening.revision});
 await post(`/sessions/${s.id}/screen`,{operation:'turn',itemId:'u1',questionId:opening.questionId,revision:opening.revision,text:'I owned the client-side fallback and wrote its tests.',final:true});
 
 if(operation==='crash-save'){
  if(!pool)readiness.save=async()=>{process.exit(77);};
  else{
   const {default:pg}=await import('pg');const query=pg.Client.prototype.query;pg.Client.prototype.query=function(sql,...args){if(String(sql).startsWith('INSERT INTO preparation_accounts'))process.exit(77);return query.call(this,sql,...args);};
  }
 }
 if(operation.startsWith('unknown-')){
  const committed=operation==='unknown-commit';
  if(pool){
   const {default:pg}=await import('pg');const query=pg.Client.prototype.query;let injected=false;
   pg.Client.prototype.query=function(sql,...args){
    if(sql==='BEGIN')this.recoveryWriting=false;
    if(String(sql).startsWith('INSERT INTO preparation_accounts'))this.recoveryWriting=true;
    if(sql==='COMMIT'&&this.recoveryWriting&&!injected){injected=true;return query.call(this,committed?'COMMIT':'ROLLBACK').then(()=>{throw Error('Synthetic uncertain transaction outcome');});}
    return query.call(this,sql,...args);
   };
  }else{
   const original=readiness.stageSavedReport.bind(readiness);readiness.stageSavedReport=async(...args)=>{if(committed)await original(...args);throw Error('Synthetic uncertain stage outcome');};
  }
 }
 let results;
 if(['late-worker','dispute-during-generation'].includes(operation)){
  const finishing=post('/reports',{sessionId:s.id});await began;
  if(operation==='late-worker')await app.inject({method:'DELETE',url:`/sessions/${s.id}`});
  else await post(`/sessions/${s.id}/screen`,{operation:'dispute',inputId:'u1',correction:'Excluded during processing'});
  unblock();results=[await finishing];
 }else if(operation==='concurrent')results=await Promise.all([post('/reports',{sessionId:s.id}),post('/reports',{sessionId:s.id})]);
 else results=[await post('/reports',{sessionId:s.id})];
 if(operation==='crash-save')throw Error('Crash boundary not reached');
 if(operation==='dispute'){
  const report=results[0].json();await post(`/sessions/${s.id}/screen`,{operation:'dispute',inputId:report.projectScreen.inputId,correction:'Excluded by synthetic owner'});
 }
 if(operation==='delete')await app.inject({method:'DELETE',url:'/readiness'});
 await writeFile(join(dir,'first.json'),JSON.stringify({statuses:results.map(r=>r.statusCode),bodies:results.map(r=>r.json()),modelCalls}));
 if(['lost-response','private-loss'].includes(operation))process.exit(77);
 console.log(JSON.stringify({statuses:results.map(r=>r.statusCode),modelCalls}));

}
if(operation==='recover'){
 const {id,beforeAllowance}=JSON.parse(await readFile(join(dir,'session.json'),'utf8'));
 if(process.env.RECOVERY_EXPIRED==='true'){const now=Date.now;Date.now=()=>now()+60*60*1000;}
 const recovered=await post('/reports',{sessionId:id});
 const other=await app.inject({method:'GET',url:`/reports/${id}`,headers:{'x-owner':'other-owner'}});
 const visible=await app.inject({method:'GET',url:`/reports/${id}`});
 const account=await app.inject('/plans/me');
 const state=await plans.getState('synthetic-owner'),dashboard=await readiness.dashboard('synthetic-owner');
 const storage=pool?(await pool.query('SELECT data FROM preparation_accounts WHERE user_id=$1',['synthetic-owner'])).rows:JSON.parse(await readFile(join(dir,'readiness.json'),'utf8'));
 console.log(JSON.stringify({beforeAllowance,privateAnswerPersisted:JSON.stringify(storage).includes('I owned the client-side fallback and wrote its tests.'),priorPreserved:dashboard.reports.some(r=>r.id==='prior-history'&&r.report.projectScreen.quote==='Previous synthetic answer'),status:recovered.statusCode,body:recovered.json(),ownerGet:visible.statusCode,otherGet:other.statusCode,accountGet:account.statusCode,state,reports:dashboard.reports.filter(r=>r.id!=='prior-history').map(r=>r.id),tasks:dashboard.tasks.filter(t=>t.id.includes('project-screen')&&!t.id.startsWith('prior-history:')).map(t=>t.id),modelCalls}));
}
await app.close();if(pool)await pool.end();
