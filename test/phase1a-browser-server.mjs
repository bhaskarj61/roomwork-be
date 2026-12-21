// Explicit test runner only. Never imported by server.js; synthetic stores and
// mocked provider requests. No real account, credentials or paid calls.
import Fastify from 'fastify';import {mkdtemp,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
process.env.OPENAI_API_KEY='synthetic-provider-disabled';process.env.ROOMWORK_PHASE1A='true';
const {interviewRoutes}=await import('../src/routes/interviews.js');
const {InterviewService}=await import('../src/application/interview-service.js');
const {MemorySessionRepository}=await import('../src/infrastructure/memory-session-repository.js');
const {PlanService}=await import('../src/application/plan-service.js');
const {LocalPlanRepository}=await import('../src/infrastructure/local-plan-repository.js');
const {LocalReadinessRepository}=await import('../src/infrastructure/local-readiness-repository.js');
const {planRoutes}=await import('../src/routes/plans.js');const {readinessRoutes}=await import('../src/routes/readiness.js');
const dir=await mkdtemp(join(tmpdir(),'roomwork-phase1a-'));const plans=new LocalPlanRepository(join(dir,'plans.json'));const readiness=new LocalReadinessRepository(join(dir,'readiness.json'));const user={id:'phase1a-synthetic',email:'synthetic@example.test'};if(process.env.PHASE1A_BROWSER_PACK==='true')await plans.grantLocalPack(user.id,'browser-fixture');
const originalFetch=globalThis.fetch;let calls=0;
globalThis.fetch=async(url,options)=>{
 if(String(url).includes('api.openai.com')){
  calls++;if(String(url).includes('client_secrets'))return Response.json({value:'test-only-token'});
  if(String(url).endsWith('/responses')){
   const body=JSON.parse(options.body),turn=JSON.parse(body.input[0].content[0].text).filter(t=>t.speaker==='You').at(-1);
   const r={sessionSummary:'You identified your implementation.',evidenceLevel:'limited',skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null,evidenceTurnIds:[],evidence:'Not assessed',nextStep:'Explain verification.'}])),strengths:[],focusAreas:[],answerFeedback:[{turnId:turn.id,excerpt:turn.text,correction:'The response does not yet establish how a retry is tied to the original operation.',improvedAnswer:'Describe a test and its expected outcome.',nextExercise:'How would you verify that retrying preserves the intended result?'}],topicCoverage:[],nextPractice:'Name one failure and the expected result of a test.'};
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(r)}]}]});
  }
  throw Error('Unstubbed provider request blocked');
 }
 return originalFetch(url,options);
};
const app=Fastify({logger:false});app.decorateRequest('user',null);app.addHook('onRequest',async req=>{req.user=user;});
const auth=async()=>{};
app.get('/v1/auth/me',async()=>({user}));app.get('/v1/auth/google/config',async()=>({enabled:false}));app.get('/v1/health',async()=>({status:'ok',aiConfigured:true}));
app.get('/test/provider-count',async()=>({calls}));
await app.register(planRoutes,{prefix:'/v1',service:new PlanService(plans),requireAuth:auth});await app.register(readinessRoutes,{prefix:'/v1',repository:readiness,requireAuth:auth,adminEmails:[]});
await app.register(interviewRoutes,{prefix:'/v1',service:new InterviewService(new MemorySessionRepository()),requireAuth:auth,planService:new PlanService(plans),readinessRepository:readiness,phase1A:true});
await app.listen({host:'127.0.0.1',port:8093});
const {createServer}=await import('../../interview-coach-web/node_modules/vite/dist/node/index.js');
const mockSource=await readFile(new URL('./phase1a-browser-mocks.js',import.meta.url),'utf8');
const vite=await createServer({plugins:[{name:'synthetic-media-test-only',transformIndexHtml(){return [{tag:'script',children:mockSource,injectTo:'head-prepend'}];}}],root:join(process.cwd(),'../interview-coach-web'),server:{host:'127.0.0.1',port:8092,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:8093',rewrite:p=>p.replace(/^\/api/,'/v1')}}}});await vite.listen();console.log('Synthetic test app: http://127.0.0.1:8092/prepare');
