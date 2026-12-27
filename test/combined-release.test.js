import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import Fastify from 'fastify';
import {InterviewService} from '../src/application/interview-service.js';
import {MemorySessionRepository} from '../src/infrastructure/memory-session-repository.js';
import {InterviewDirector} from '../src/application/interview-director.js';
import {ReadinessRepository} from '../src/application/readiness-repository.js';
import {readinessRoutes} from '../src/routes/readiness.js';
import {QUESTION_BANK,selectRoleQuestions,selectUnplannedRoleQuestion} from '../src/domain/question-bank.js';
import {applyFeedback,feedbackSummary,validateFeedbackPatch} from '../src/domain/product-feedback.js';
import {projectOpening,responsiveProbe} from '../src/domain/general-question-variety.js';
class Memory extends ReadinessRepository{data={accounts:{},feedback:[]};async update(fn){return fn(this.data);}}
const roles=Object.keys(QUESTION_BANK),levels=['Early career · 0–2 years','Mid-level · 3–5 years','Senior · 6+ years'];
const exchanges=[];
for(const role of roles)for(const level of levels)test('three saved rounds, delivery, repetition and extra novelty: '+role+' '+level,async(t)=>{
 const originalRandom=Math.random;let seed=17;Math.random=()=>((seed=seed*16807%2147483647)-1)/2147483646;t.after(()=>{Math.random=originalRandom;});
 const repo=new Memory,service=new InterviewService(new MemorySessionRepository());let now=1000;
 const director=new InterviewDirector({now:()=>now});let previous=[];
 for(let round=0;round<3;round++){
  const recent=await repo.recentGeneralQuestionIds('owner',role);
  const started=service.start({userId:'owner',role,level,projectContext:'Fictional React Node checkout with SQL',jobDescription:'JavaScript APIs and accessibility',ordinary:true,deliveredQuestionIds:recent});
  const session=service.getActiveSession(started.id,'owner');session.maxDurationSeconds=900;director.start(session);director.activate(session.id,'owner');
  const planned=session.questions.filter(q=>q.questionKey);assert.equal(planned.length,2);
  for(const q of planned)assert.ok(!recent.includes(q.questionKey));
  assert.deepEqual(director.deliveredKeys(session.id,'owner'),[]);
  // Transition on the existing server clock; paraphrase with a conversational prefix.
  now+=280000;const decision=director.turn(session.id,'owner',{eventId:'project',text:'I implemented the renderer and compared an integration test.'});
  const q=planned[0],text='Thinking about your project, '+q.prompt.replace(/^How /,'In what way ');
  const receipt={selectionId:decision.selectionId,responseId:'response-'+round,status:'completed',playbackComplete:true,text};
  const a=director.turn(session.id,'owner',{eventId:'answer',text:'I would verify the response with an integration test.',deliveries:[receipt]});
  assert.ok(director.deliveredKeys(session.id,'owner').includes(q.questionKey));
  const repeated=director.turn(session.id,'owner',{eventId:'repeat',text:'Please repeat the question.'});assert.equal(repeated.selectionId,a.selectionId);
  director.confirmDeliveries(session.id,'owner',[receipt]);assert.equal(director.deliveredKeys(session.id,'owner').length,1);
  const extra=director.turn(session.id,'owner',{eventId:'extra',text:'I verified the result and compared the expected response.'});assert.notEqual(extra.questionId,q.questionKey);assert.ok(!recent.includes(extra.questionId));
  const keys=director.deliveredKeys(session.id,'owner');repo.data.accounts.owner??={reports:[]};repo.data.accounts.owner.reports.push({id:started.id,role,report:{generalInterview:true,generalQuestionKeys:keys,questionDeliveryVersion:1}});
  exchanges.push({role,level,round:round+1,selectedProject:'Fictional checkout renderer',opening:session.questions[0].prompt,deliveredQuestion:text,questionKey:q.questionKey,candidateAnswer:'I would verify the response with an integration test.',nextInstruction:a.instruction,extraQuestion:extra.questionId,confirmedKeys:keys});previous.push(q.questionKey);
 }
 assert.equal(new Set(previous).size,3);
 assert.deepEqual(await repo.recentGeneralQuestionIds('other',role),[]);assert.deepEqual(await repo.recentGeneralQuestionIds('owner',roles.find(r=>r!==role)),[]);
 assert.equal((await repo.recentGeneralQuestionIds('owner',role)).length,2);await repo.delete('owner');assert.deepEqual(await repo.recentGeneralQuestionIds('owner',role),[]);
});
test('unconfirmed, unrelated, interrupted, cancelled, wrong owner and unissued delivery rejected',()=>{
 let now=1;const s=new InterviewService(new MemorySessionRepository()),r=s.start({userId:'a',role:roles[0],level:levels[0],ordinary:true,projectContext:''}),session=s.getActiveSession(r.id,'a');const d=new InterviewDirector({now:()=>now});d.start(session);let state=d.activate(r.id,'a');now+=75000;state=d.turn(r.id,'a',{eventId:'p',text:'I built the page and checked it.'});const q=session.questions[1];
 const good={selectionId:state.selectionId,responseId:'r',status:'completed',playbackComplete:true,text:q.prompt};
 for(const patch of [{status:'cancelled'},{interrupted:true},{playbackComplete:false},{selectionId:'forged'},{text:'What is your favourite colour?'},{status:'incomplete'}]){d.confirmDeliveries(r.id,'a',[{...good,...patch}]);assert.deepEqual(d.deliveredKeys(r.id,'a'),[]);}
 assert.throws(()=>d.confirmDeliveries(r.id,'b',[good]),{statusCode:404});d.confirmDeliveries(r.id,'a',[good]);assert.deepEqual(d.deliveredKeys(r.id,'a'),[q.questionKey]);
});
test('opening changes actual question and depth guidance is role/level appropriate without timing changes',()=>{assert.equal(new Set(['contribution','design','bug','verification'].map(f=>projectOpening(f,true,'Frontend Engineer'))).size,4);for(const key of ['fe-search-race','be-duplicate-charge','fs-stale-client']){const q=Object.values(QUESTION_BANK).flatMap(b=>b.scenarios).find(q=>q.questionKey===key);assert.equal(new Set(levels.map(level=>responsiveProbe({answer:'I inspected the requests.',level,question:q}))).size,3);}});
test('optional answers independent, finite, editable, deduplicated and unanswered not No',()=>{
 const data={feedback:[]},base={kind:'experience',eventId:'experience:s',sessionId:'s',channel:'realism',realism:'Yes',mutationId:'mutation-realism-001',expectedRevision:0};
 applyFeedback(data,'a',base);applyFeedback(data,'a',base);assert.equal(data.feedback.length,1);
 assert.throws(()=>applyFeedback(data,'a',{...base,channel:'willingness',realism:undefined,willingness:'Unsure',mutationId:'mutation-willing-001'}));
});
// Build patches without undefined properties, just as the HTTP JSON boundary does.
test('optional channel revisions, skip and summary denominators preserve existing ratings',()=>{
 const data={feedback:[]},base={kind:'experience',eventId:'experience:s',sessionId:'s',mutationId:'mutation-realism-001',expectedRevision:0};
 applyFeedback(data,'a',{...base,channel:'realism',realism:'Yes'});applyFeedback(data,'a',{...base,mutationId:'mutation-willing-001',channel:'willingness',willingness:'Unsure'});
 applyFeedback(data,'a',{...base,mutationId:'mutation-rating-001',channel:'rating',rating:4});
 applyFeedback(data,'b',{...base,channel:'rating',rating:2});let s=feedbackSummary(data.feedback);assert.equal(s.realism.answered,1);assert.equal(s.realism.eligible,2);assert.equal(s.realism.counts.No,0);assert.equal(s.willingness.counts.Unsure,1);
 applyFeedback(data,'a',{...base,mutationId:'mutation-realism-002',expectedRevision:1,channel:'realism',realism:null});s=feedbackSummary(data.feedback);assert.equal(s.realism.answered,0);assert.equal(s.average,3);
 for(const value of ['Maybe',false,1,'yes'])assert.throws(()=>validateFeedbackPatch({...base,channel:'realism',realism:value}));
});
test('account aggregates guarded, no-store and private failures do not affect feedback',async()=>{
 const app=Fastify(),repo=new Memory;repo.accountCounts=async()=>({googleAccounts:3,newAccountsToday:1,accountsWithValidSessions:2,updatedAt:'2026-12-27T00:00:00Z'});
 await app.register(readinessRoutes,{repository:repo,adminEmails:['admin@test'],requireAuth:async(req,reply)=>{if(!req.headers.owner)return reply.code(401).send({error:'Sign in'});req.user={id:req.headers.owner,email:req.headers.owner+'@test'};}});
 for(const owner of [null,'candidate']){const r=await app.inject({url:'/admin/accounts',headers:owner?{owner}:{}});assert.ok([401,403].includes(r.statusCode));}
 const res=await app.inject({url:'/admin/accounts',headers:{owner:'admin'}});assert.equal(res.statusCode,200);assert.equal(res.headers['cache-control'],'private, no-store');assert.deepEqual(Object.keys(res.json()).sort(),['accountsWithValidSessions','googleAccounts','newAccountsToday','updatedAt'].sort());
 repo.accountCounts=async()=>{throw Error('unavailable');};assert.equal((await app.inject({url:'/admin/accounts',headers:{owner:'admin'}})).statusCode,500);assert.equal((await app.inject({url:'/admin/feedback?version=2',headers:{owner:'admin'}})).statusCode,200);await app.close();
});
test.after(()=>{if(process.env.COMBINED_EVIDENCE)fs.writeFileSync(process.env.COMBINED_EVIDENCE,JSON.stringify({kind:'Offline actual service/director exchanges; synthetic playback and candidate answers; no AI or live voice',exchanges},null,2));});

test('fresh in-round family outranks repeated relevance; intentional retry can transfer the same skill',()=>{const selected=selectRoleQuestions('frontend-engineer',{variety:true,context:'JavaScript',random:()=>0});assert.notEqual(selected.fundamental.topic,selected.scenario.topic);const extra=selectUnplannedRoleQuestion('frontend-engineer',2,new Set(['fe-async','fe-search-race']), 'JavaScript',()=>0);assert.notEqual(extra.topic,'async');const retry=selectRoleQuestions('frontend-engineer',{variety:true,recentQuestionIds:['fe-async'],retrySkill:{topics:['async']},random:()=>0});assert.equal(retry.scenario.topic,'async');assert.notEqual(retry.scenario.questionKey,'fe-async');});

test('terminal metadata recovery without an in-memory director never fabricates history or blocks feedback',()=>{const d=new InterviewDirector;assert.deepEqual(d.reportDeliveryKeys('recovered','owner',[]),[]);});

test('expired delivery bookkeeping cannot block a delayed report, while ownership still holds',()=>{let now=0;const service=new InterviewService(new MemorySessionRepository()),r=service.start({userId:'a',role:roles[0],level:levels[0],ordinary:true}),d=new InterviewDirector({now:()=>now});d.start(service.getActiveSession(r.id,'a'));now=31*60*1000;assert.deepEqual(d.reportDeliveryKeys(r.id,'a',[]),[]);assert.throws(()=>d.reportDeliveryKeys(r.id,'other',[]),{statusCode:404});});
