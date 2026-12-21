import {threads,proposal} from './phase1c-fixtures.js';
// Explicit test runner only. Never imported by server.js; synthetic stores and
// mocked provider requests. No real account, credentials or paid calls.
import Fastify from 'fastify';import {mkdtemp,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
process.env.OPENAI_API_KEY='synthetic-provider-disabled';process.env.ROOMWORK_PHASE1A='true';process.env.ROOMWORK_PHASE1B='true';process.env.ROOMWORK_PHASE1C=process.env.PHASE1C_BROWSER_OFF==='true'?'false':'true';
const {interviewRoutes}=await import('../src/routes/interviews.js');
const {InterviewService}=await import('../src/application/interview-service.js');
const {MemorySessionRepository}=await import('../src/infrastructure/memory-session-repository.js');
const {PlanService}=await import('../src/application/plan-service.js');
const {LocalPlanRepository}=await import('../src/infrastructure/local-plan-repository.js');
const {LocalReadinessRepository}=await import('../src/infrastructure/local-readiness-repository.js');
const {planRoutes}=await import('../src/routes/plans.js');const {readinessRoutes}=await import('../src/routes/readiness.js');
let plannerDelay=0,plannerCalls=0;
const dir=await mkdtemp(join(tmpdir(),'roomwork-phase1c-'));const plans=new LocalPlanRepository(join(dir,'plans.json'));const readiness=new LocalReadinessRepository(join(dir,'readiness.json'));let user={id:'phase1a-synthetic',email:'synthetic@example.test'};if(process.env.PHASE1A_BROWSER_PACK==='true')await plans.grantLocalPack(user.id,'browser-fixture');
const originalFetch=globalThis.fetch;let calls=0;const outbound=[];const answerQuestions=new Map(threads.flatMap(t=>t.turns));
globalThis.fetch=async(url,options)=>{
 if(String(url).includes('api.openai.com')){
  calls++;if(String(url).includes('client_secrets'))return Response.json({value:'test-only-token'});
  if(String(url).endsWith('/responses')){
   const body=JSON.parse(options.body);outbound.push(body);if(body.text?.format?.name==='interview_move'){const c=JSON.parse(body.input),q=answerQuestions.get(c.latest.text)??'What did you observe when you checked that behavior?';const p=proposal(q,c.latest.id,'verification',c.evidence.map(e=>e.id));return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(p)}]}]});}const turn=JSON.parse(body.input[0].content[0].text).filter(t=>t.speaker==='You').at(-1);
   const r={sessionSummary:'You identified your implementation.',evidenceLevel:'limited',skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null,evidenceTurnIds:[],evidence:'Not assessed',nextStep:'Explain verification.'}])),strengths:[],focusAreas:[],answerFeedback:[{turnId:turn.id,excerpt:turn.text,correction:'A concrete verification example has not yet been established.',improvedAnswer:'Describe a test and its expected outcome.',nextExercise:'How would you test the expected result under a changed constraint?'}],topicCoverage:[],nextPractice:'Name one failure and the expected result of a test.'};
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(r)}]}]});
  }
  throw Error('Unstubbed provider request blocked');
 }
 return originalFetch(url,options);
};
const app=Fastify({logger:false});app.decorateRequest('user',null);app.addHook('onRequest',async req=>{req.user=user;});
const auth=async()=>{};
app.post('/v1/auth/logout',async()=>{user={id:'phase1b-other-synthetic',email:'other-synthetic@example.test'};return {signedOut:true};});
app.get('/v1/auth/me',async()=>({user}));app.get('/v1/auth/google/config',async()=>({enabled:false}));app.get('/v1/health',async()=>({status:'ok',aiConfigured:true}));
app.get('/test/outbound',async()=>({outbound,actualExternalCalls:0}));
app.get('/test/provider-count',async()=>({simulatedVoiceAndReport:calls,simulatedPlanner:plannerCalls,actualExternalCalls:0}));
app.post('/test/planner-delay',async req=>{plannerDelay=Math.min(9000,Math.max(0,Number(req.body?.ms)||0));return {plannerDelay};});
app.post('/test/owner',async req=>{user={id:req.body?.other?'phase1b-other-synthetic':'phase1a-synthetic',email:'synthetic@example.test'};return {user};});
app.get('/test/allowance',async()=>plans.getState(user.id));
await app.register(planRoutes,{prefix:'/v1',service:new PlanService(plans),requireAuth:auth});await app.register(readinessRoutes,{prefix:'/v1',repository:readiness,requireAuth:auth,adminEmails:[]});
await app.register(interviewRoutes,{prefix:'/v1',service:new InterviewService(new MemorySessionRepository()),requireAuth:auth,planService:new PlanService(plans),readinessRepository:readiness,phase1A:true,phase1B:true,phase1C:process.env.PHASE1C_BROWSER_OFF!=='true',preparationProvider:async()=>{plannerCalls++;await new Promise(r=>setTimeout(r,plannerDelay));return {projects:[]};}});
await app.listen({host:'127.0.0.1',port:8093});
const {createServer}=await import('../../interview-coach-web/node_modules/vite/dist/node/index.js');
let mockSource=await readFile(new URL('./phase1a-browser-mocks.js',import.meta.url),'utf8');
mockSource+=`
const TestPeer=window.RTCPeerConnection;window.RTCPeerConnection=class extends TestPeer{constructor(){super();window.__syntheticPeer=this;}};
document.addEventListener('DOMContentLoaded',()=>{const panel=document.createElement('details');panel.style='position:fixed;bottom:0;right:0;z-index:99999;background:#fff;padding:8px;color:#000;font:12px sans-serif;max-width:340px';panel.innerHTML='<summary>Synthetic verification input</summary><label>Simulated final answer<textarea id="synthetic-answer"></textarea></label><button id="synthetic-send">Send simulated answer</button>';document.body.append(panel);panel.querySelector('button').onclick=()=>{const c=window.__syntheticPeer?.channel;if(!c)return;const id='browser-'+Date.now(),text=panel.querySelector('textarea').value;for(const event of [{type:'input_audio_buffer.speech_started',item_id:id},{type:'input_audio_buffer.speech_stopped',item_id:id},{type:'conversation.item.input_audio_transcription.completed',item_id:id,transcript:text}])c.onmessage?.({data:JSON.stringify(event)});};});
`;
const vite=await createServer({plugins:[{name:'synthetic-media-test-only',transformIndexHtml(){return [{tag:'script',children:mockSource,injectTo:'head-prepend'}];}}],root:join(process.cwd(),'../interview-coach-web'),server:{host:'127.0.0.1',port:8092,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:8093',rewrite:p=>p.replace(/^\/api/,'/v1')}}}});await vite.listen();console.log('Synthetic test app: http://127.0.0.1:8092/prepare');
