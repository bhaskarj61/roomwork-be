// Explicit test runner only. Never imported by server.js; synthetic stores and
// mocked provider requests. No real account, credentials or paid calls.
import Fastify from 'fastify';import {mkdtemp,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
process.env.OPENAI_API_KEY='synthetic-provider-disabled';process.env.ROOMWORK_PHASE1A='false';process.env.ROOMWORK_PHASE1B='false';process.env.ROOMWORK_PHASE1C='false';
const {interviewRoutes}=await import('../src/routes/interviews.js');
const {InterviewService}=await import('../src/application/interview-service.js');
const {MemorySessionRepository}=await import('../src/infrastructure/memory-session-repository.js');
const {PlanService}=await import('../src/application/plan-service.js');
const {LocalPlanRepository}=await import('../src/infrastructure/local-plan-repository.js');
const {LocalReadinessRepository}=await import('../src/infrastructure/local-readiness-repository.js');
const {planRoutes}=await import('../src/routes/plans.js');const {readinessRoutes}=await import('../src/routes/readiness.js');
let plannerDelay=0,plannerCalls=0;
const dir=process.env.MVP_STORE_DIR??await mkdtemp(join(tmpdir(),'roomwork-mvp-'));if(!dir.startsWith(tmpdir())&&!dir.startsWith('/private/tmp/'))throw Error('Review stores must be disposable temp paths');console.log('Disposable review store:',dir);const plans=new LocalPlanRepository(join(dir,'plans.json'));const readiness=new LocalReadinessRepository(join(dir,'readiness.json'));let user={id:'phase1a-synthetic',email:'synthetic@example.test'};if(process.env.PHASE1A_BROWSER_PACK==='true')await plans.grantLocalPack(user.id,'browser-fixture');
const boundary={simulated:[],blocked:[],passthrough:[]};let calls=0;
const evidence={requests:[],reports:[]};let reportDelay=0,disputeDelay=0,failReports=0;let releaseReport=null,releaseDispute=null;
globalThis.fetch=async(url,options)=>{
 if(String(url).includes('api.openai.com')){
  calls++;boundary.simulated.push(String(url));if(String(url).includes('client_secrets'))return Response.json({value:'test-only-token'});
  if(String(url).endsWith('/responses')){
   if(failReports>0){failReports--;return Response.json({error:{message:'Synthetic report provider unavailable'}},{status:503});}
   const body=JSON.parse(options.body);evidence.reports.push(body);if(reportDelay)await new Promise(r=>{releaseReport=r;});if(body.text.format.name==='roomwork_ordinary_answer_review'){
    const input=JSON.parse(body.input[0].content[0].text),r={summary:'You described your implementation. Add the missing failure check.',skills:[],answers:input.sources.map(source=>({turnId:source.turnId,status:'Partly answered',heading:'Explain your failure check',whatWorked:source.text.includes('tested')?'You described a test you performed.':'',improvement:'Add one failure check and the expected result.',why:'It distinguishes a working happy path from reliable error handling.',stronger:'For example, I would simulate a rejected submission and check that the original input remains editable.',exercise:'Describe one failure check and its expected result.'}))};return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(r)}]}]});
   } const turn=JSON.parse(body.input[0].content[0].text).filter(t=>t.speaker==='You').at(-1);
   const r={sessionSummary:'You identified your implementation.',evidenceLevel:'limited',skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null,evidenceTurnIds:[],evidence:'Not assessed',nextStep:'Explain verification.'}])),strengths:[],focusAreas:[],answerFeedback:[{turnId:turn.id,excerpt:turn.text,supportedExcerpt:turn.text.includes('tested successful')?'tested successful submissions':'',correction:'Explain the missing failure check and its expected outcome.',improvedAnswer:'I tested the successful path. Next I would check the failure I mentioned and state the expected result.',nextExercise:'How would you test the expected result under a changed constraint?'}],topicCoverage:[],nextPractice:'Name one failure and the expected result of a test.'};
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(r)}]}]});
  }
  throw Error('Unstubbed provider request blocked');
 }
 boundary.blocked.push(String(url));throw Error('External network disabled in MVP review');
};
const app=Fastify({logger:false});app.decorateRequest('user',null);app.addHook('onRequest',async req=>{req.user=user;});
const auth=async(req,reply)=>{if(!req.user)return reply.code(401).send({error:'Synthetic signed-out account'});};
app.post('/v1/auth/logout',async()=>{user=null;return {signedOut:true};});
app.get('/v1/auth/me',async()=>({user}));app.get('/v1/auth/google/config',async()=>({enabled:false}));app.get('/v1/health',async()=>({status:'ok',aiConfigured:true}));
app.get('/test/provider-count',async()=>({simulatedVoiceAndReport:calls,simulatedPlanner:plannerCalls,boundary,actualExternalCalls:boundary.passthrough.length}));
app.post('/test/planner-delay',async req=>{plannerDelay=Math.min(9000,Math.max(0,Number(req.body?.ms)||0));return {plannerDelay};});
app.post('/test/owner',async req=>{user={id:req.body?.other?'phase1b-other-synthetic':'phase1a-synthetic',email:process.env.NAVIGATION_REVIEW==='true'&&req.body?.admin?'navigation-admin@example.test':'synthetic@example.test'};return {user};});
app.get('/test/allowance',async()=>plans.getState(user.id));
await app.register(planRoutes,{prefix:'/v1',service:new PlanService(plans),requireAuth:auth});await app.register(readinessRoutes,{prefix:'/v1',repository:readiness,requireAuth:auth,adminEmails:process.env.NAVIGATION_REVIEW==='true'?['navigation-admin@example.test']:[]});
await app.register(interviewRoutes,{prefix:'/v1',service:new InterviewService(new MemorySessionRepository()),requireAuth:auth,planService:new PlanService(plans),readinessRepository:readiness,phase1A:false,phase1B:false,phase1C:false,preparationProvider:async()=>{plannerCalls++;await new Promise(r=>setTimeout(r,plannerDelay));return [];}});
app.addHook('preHandler',async req=>{if(req.url.startsWith('/v1/'))evidence.requests.push({url:req.url,owner:req.user?.id,body:req.body});if(req.url.startsWith('/v1/readiness/reports/')&&req.url.endsWith('/evidence')&&disputeDelay)await new Promise(r=>{releaseDispute=r;});});
app.post('/test/delays',async req=>{reportDelay=req.body?.report?1:0;disputeDelay=req.body?.dispute?1:0;return {reportDelay,disputeDelay};});
app.post('/test/report-failure',async req=>{failReports=req.body?.once?1:0;return {failReports};});
app.post('/test/release',async()=>{releaseReport?.();releaseDispute?.();releaseReport=null;releaseDispute=null;return {released:true};});
app.get('/test/evidence',async()=>evidence);
app.get('/test/reference/:id',async req=>evidence.reference?.find(r=>r.fixture===req.params.id)?.report??{});
app.post('/test/block-external',async()=>{try{await fetch('https://forbidden.example.test/');}catch{}return boundary;});

const stagingRoot=process.env.STAGING_EVIDENCE_ROOT;
if(!stagingRoot)throw Error('Explicit synthetic evidence directory required');
const fixtureObject=JSON.parse(await readFile(join(stagingRoot,process.env.STAGING_BASELINE==='true'?'report-reproducer-before.json':'report-reproducer-after.json'),'utf8'));
const stagingReport={...(fixtureObject.before??fixtureObject),interviewMetadata:{role:'frontend-engineer',level:'Senior',elapsedSeconds:180,interviewDate:'2026-12-21T10:00:00Z'},savedReportId:null};
app.get('/test/staging-temp',async()=>stagingReport);
app.get('/v1/payments/config',async()=>({enabled:Boolean(user&&user.id==='phase1a-synthetic'),mode:'test',paused:false,offers:[{id:'starter',name:'Starter',pricePaise:9900,interviewCredits:1,maxDurationSeconds:900},{id:'prep_pack',name:'Interview preparation',pricePaise:39900,interviewCredits:5,maxDurationSeconds:900}]}));
await readiness.save('phase1a-synthetic',{id:'staging-ownership',role:'frontend-engineer',level:'Senior'},stagingReport,'synthetic');

await app.ready();
if(process.env.MVP_SEED==='true'&&!(await readiness.dashboard(user.id)).reports.length){
 const session=(await app.inject({method:'POST',url:'/v1/sessions',payload:{role:'frontend-engineer',level:'Senior',saveProgress:true}})).json();
 const result=await app.inject({method:'POST',url:'/v1/reports',payload:{sessionId:session.id,transcript:[{speaker:'Alex',text:'How did you verify the submission flow?'},{speaker:'You',text:'I built the submit handler and tested successful submissions, but did not check repeated taps.'}]}});
 console.log('Synthetic report seed:',result.statusCode);
}
if(process.env.STUDIO_SEED==='true'){
 for(const [role,question,answer] of [
 ['backend-engineer','How do you avoid conflicting updates?','We wait for the lock.'],
 ['fullstack-engineer','Which part of the checkout did you personally implement?','My team built it. I only wrote tests.']]){
 const created=(await app.inject({method:'POST',url:'/v1/sessions',payload:{role,level:'Mid-level',saveProgress:true}})).json();
 const result=await app.inject({method:'POST',url:'/v1/reports',payload:{sessionId:created.id,transcript:[{speaker:'Alex',text:question},{speaker:'Alex',text:'Take your time.'},{speaker:'You',text:answer}]}});
 console.log('Studio synthetic seed:',role,result.statusCode);
 }
}

if(process.env.REPORT_REFERENCE_SEED==='true'){
 const fixtures=JSON.parse(await readFile(new URL('../../tools/report-mvp/reports.test-only.json',import.meta.url),'utf8'));
 for(const fixture of fixtures){
  const role={'Frontend':'frontend-engineer','Backend':'backend-engineer','Full-stack':'fullstack-engineer'}[fixture.role];
  const session=(await app.inject({method:'POST',url:'/v1/sessions',payload:{role,level:fixture.level,saveProgress:true}})).json();
  if(!session.id)throw Error('Synthetic session could not start');
  const transcript=fixture.items.filter(x=>x.tone!=='unknown').flatMap(x=>[{speaker:'Alex',text:x.q},{speaker:'You',text:x.a}]);
  const normalFetch=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{if(!String(url).endsWith('/responses'))throw Error('Unstubbed request');const body=JSON.parse(options.body);evidence.reports.push(body);calls++;const {sources}=JSON.parse(body.input[0].content[0].text);const ids=new Map(fixture.items.map(x=>[x.id,sources.find(v=>v.question===x.q)?.turnId]));const answers=sources.map(source=>{const x=fixture.items.find(x=>x.q===source.question);if(!x)throw Error('Fixture source mismatch');return {turnId:source.turnId,status:{strong:'Supported',deepen:'Partly answered',revisit:'Needs correction'}[x.tone],heading:x.skill,skill:x.skill,observation:x.short,highlight:x.mark||'',keep:x.tone==='strong'?x.phrasing:'',whatWorked:x.tone==='strong'?x.note:'',improvement:x.tone==='strong'?'':x.note,why:x.note,stronger:x.tone==='strong'?'':x.phrasing,exercise:''};});const tips=fixture.tips.filter(t=>ids.get(t[0])).map(([id,title,action])=>({turnId:ids.get(id),title,action}));return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({summary:fixture.take,headline:{first:fixture.title,second:fixture.accent},primaryTurnId:tips[0]?.turnId||answers[0].turnId,suggestions:tips,answers,skills:[]})}]}]});};
  let result;try{result=await app.inject({method:'POST',url:'/v1/reports',payload:{sessionId:session.id,transcript}});}finally{globalThis.fetch=normalFetch;}
  if(result.statusCode!==200)throw Error('Reference report handler failed: '+result.body);
  evidence.reference??=[];evidence.reference.push({fixture:fixture.id,sessionId:session.id,transcript,report:result.json()});
 }
}
if(process.env.ONE_PASS_REVIEW==='true'){
 await readiness.save(user.id,{id:'legacy-zero',role:'frontend-engineer',level:'Senior'}, {sessionSummary:'STALE CRITIQUE: You need to understand React.',answerFeedback:[],skillAssessment:{},focusAreas:[],topicCoverage:[],nextPractice:'Stale unsupported recommendation.'},'synthetic');
 await readiness.update(data=>{const r=data.accounts[user.id].reports.find(r=>r.id==='legacy-zero');r.createdAt='2026-12-21T14:59:59Z';});
}
const apiPort=Number(process.env.MVP_API_PORT??8193),webPort=Number(process.env.MVP_WEB_PORT??8192);if(![8193,8197].includes(apiPort)||![8192,8196].includes(webPort))throw Error('Use only isolated MVP review ports');await app.listen({host:'127.0.0.1',port:apiPort});
const {createServer}=await import('../../interview-coach-web/node_modules/vite/dist/node/index.js');
const mockSource=(await readFile(new URL('./mvp-browser-mocks.js',import.meta.url),'utf8'))+`
document.addEventListener('DOMContentLoaded',()=>{const controls=document.querySelector('[aria-label="Offline test controls"]');for(const id of ['checkout','orders','board']){const b=document.createElement('button');b.textContent='Open captured '+id+' report';b.onclick=async()=>{const report=await (await fetch('/test/reference/'+id)).json();window.roomworkOffline.showCapturedReport(report);};controls.append(b);}if(${process.env.NAVIGATION_REVIEW==='true'}){const admin=document.createElement('button');admin.textContent='Switch to synthetic admin';admin.onclick=()=>window.roomworkOffline.switchAdmin();controls.append(admin);}const own=document.createElement('button');own.textContent='Open temporary ownership report';own.onclick=async()=>window.roomworkOffline.showCapturedReport(await (await fetch('/test/staging-temp')).json());controls.append(own);const b=document.createElement('button');b.textContent='Simulate black host';b.onclick=()=>{document.body.style.background='#000';document.documentElement.style.background='#000';};controls.append(b);});
`;
const vite=await createServer({configFile:false,plugins:[{name:'synthetic-controller-seams',enforce:'pre',async transform(code,id){if(!id.endsWith('/src/interview/controller.js'))return;if(process.env.STUDIO_BASELINE_CONTROLLER==='true')code=await readFile(new URL('../../outputs/studio-review/before/source/interview-coach-web/src/interview/controller.js',import.meta.url),'utf8');if(process.env.MVP_BASELINE_CONTROLLER==='true')code=await readFile(new URL('../../outputs/mvp-finish-review/before/source/interview-coach-web/src/interview/controller.js',import.meta.url),'utf8');return code.replace(/import\s+\*\s+as\s+pdfjsLib\s+from\s+['"]pdfjs-dist\/build\/pdf.mjs['"];?/, 'const pdfjsLib=window.__offlinePdf;')+`
window.roomworkOffline={readResume,showCapturedReport(report){page('review');drawReport(report);},async switchAdmin(){await fetch('/test/owner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({admin:true})});await loadAccount();window.dispatchEvent(new CustomEvent('roomwork:owner-change',{detail:currentUser?.id}));},async switchOwner(other){await fetch('/test/owner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({other})});await loadAccount();window.dispatchEvent(new CustomEvent('roomwork:owner-change',{detail:currentUser?.id}));},snapshot(){return {owner:currentUser?.id,sessionId,transcript,report:latestReport};}};`; }},{name:'synthetic-media-test-only',transformIndexHtml(){return [{tag:'script',children:mockSource,injectTo:'head-prepend'}];}}],root:join(process.cwd(),'../interview-coach-web'),server:{host:'127.0.0.1',port:webPort,strictPort:true,proxy:{'/test':{target:`http://127.0.0.1:${apiPort}`},'/api':{target:`http://127.0.0.1:${apiPort}`,rewrite:p=>p.replace(/^\/api/,'/v1')}}}});await vite.listen();console.log(`Synthetic test app: http://127.0.0.1:${webPort}/prepare`);
