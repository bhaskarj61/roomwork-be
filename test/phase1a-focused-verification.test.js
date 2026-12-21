// Verification only: synthetic users, temporary stores, no network or provider calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Fastify from 'fastify';
process.env.OPENAI_API_KEY = 'synthetic-provider-disabled';
const {interviewRoutes} = await import('../src/routes/interviews.js');
const {InterviewService} = await import('../src/application/interview-service.js');
const {MemorySessionRepository} = await import('../src/infrastructure/memory-session-repository.js');
const {PlanService} = await import('../src/application/plan-service.js');
const {LocalPlanRepository} = await import('../src/infrastructure/local-plan-repository.js');
const {LocalReadinessRepository} = await import('../src/infrastructure/local-readiness-repository.js');
const {generatePracticeReport} = await import('../src/application/report-service.js');
const {projectScreenFeedback} = await import('../src/application/project-screen-feedback.js');
const {readinessRoutes} = await import('../src/routes/readiness.js');
const notesA='I built a checkout renderer for widgets defined by a server. Older clients sometimes receive unknown widget types.';
const notesB='I built an autocomplete search screen. Older network responses sometimes replace newer results.';
const first='I owned the client-side fallback and wrote its tests.';
const specific='I skip unknown optional widgets. If a required step cannot load, I block submission and show a supported recovery route.';
const fakeReport=(answer,correction='Verification has not yet been established.',next='Which test verifies the required step cannot be bypassed?')=>({
 sessionSummary:'Synthetic report supplied by the verification runner.',evidenceLevel:'limited',
 skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null,evidenceTurnIds:[],evidence:'Not assessed',nextStep:'Explain verification.'}])),
 strengths:[],focusAreas:[],answerFeedback:[{turnId:answer.id,excerpt:answer.text,correction,improvedAnswer:'',nextExercise:next}],topicCoverage:[],nextPractice:'Describe your own test and expected result.'
});
const response=report=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(report)}]}]});

test('focused Phase 1A evidence: project/listening comparisons, projection and recovery observations',async t=>{
 const originalFetch=globalThis.fetch,originalNow=Date.now,originalRandom=Math.random;
 let clock=Date.UTC(2026,11,20,12),providerCalls=0,tokenRequests=0,reportRequests=0,mode='ok',lastInput;
 const evidence={kind:'actual HTTP routes plus separately labelled service/projection tests; synthetic auth, provider and text input; no live AI, microphone or voice',comparisons:[],anchors:[],recovery:[]};
 const dirs=[];
 Date.now=()=>clock;Math.random=()=>0.5;
 globalThis.fetch=async(url,options)=>{
  assert.match(String(url),/^https:\/\/api\.openai\.com\//,'Unexpected network target blocked');
  providerCalls++;
  if(String(url).endsWith('/client_secrets')){tokenRequests++;if(mode==='connection')throw new Error('Synthetic connection failure');return Response.json({value:'synthetic',expires_at:0});}
  assert.ok(String(url).endsWith('/responses'));reportRequests++;
  assert.ok(options.signal,'Real report timeout signal must be configured');
  if(mode==='timeout')throw new DOMException('Synthetic timeout rejection','TimeoutError');
  lastInput=JSON.parse(JSON.parse(options.body).input[0].content[0].text);
  return response(fakeReport(lastInput.filter(x=>x.speaker==='You').at(-1)));
 };
 async function setup(dir){
  if(!dir){dir=await mkdtemp(join(tmpdir(),'roomwork-focused-'));dirs.push(dir);}
  const plans=new LocalPlanRepository(join(dir,'plans.json')),readiness=new LocalReadinessRepository(join(dir,'readiness.json'));
  const service=new InterviewService(new MemorySessionRepository()),app=Fastify();
  app.decorateRequest('user',null);app.addHook('onRequest',async req=>{req.user={id:'synthetic-verification'};});
  await app.register(interviewRoutes,{service,requireAuth:async()=>{},planService:new PlanService(plans),readinessRepository:readiness,phase1A:true});
  await app.register(readinessRoutes,{repository:readiness,requireAuth:async()=>{}});
  t.after(()=>app.close());
  const post=(url,payload={})=>app.inject({method:'POST',url,payload});
  const ok=async(url,payload)=>{const r=await post(url,payload);assert.equal(r.statusCode,200,r.body);return r.json();};
  const start=async(notes=notesA,saveProgress=true)=>ok('/sessions',{role:'frontend-engineer',level:'senior',projectContext:notes,jobDescription:'',saveProgress});
  async function deliver(s,r){if(r.action==='proposal')r=await ok(`/sessions/${s.id}/screen`,{operation:'proposal',ticket:r.ticket,...r.options[0],text:r.options[0].line});if(r.approval){const a=r.approval;await ok(`/sessions/${s.id}/screen`,{operation:'claim',deliveryId:a.deliveryId,revision:a.revision});await ok(`/sessions/${s.id}/screen`,{operation:'delivered',questionId:a.questionId,revision:a.revision});}return r;}
  const open=async s=>{await ok(`/sessions/${s.id}/realtime-token`);return deliver(s,await ok(`/sessions/${s.id}/screen`,{operation:'open'}));};
  const answer=(s,q,text,id='u1')=>ok(`/sessions/${s.id}/screen`,{operation:'turn',itemId:id,text,questionId:q.approval.questionId,revision:q.approval.revision,final:true}).then(r=>deliver(s,r));
  return {dir,app,plans,readiness,service,post,ok,start,open,answer};
 }
 try{
  for(const [label,notes,answer]of [['A',notesA,first],['B',notesB,first],['C',notesA,specific],['ownership',notesA.replace('I built','My team built'),'I only wrote the tests.']]){
   const x=await setup(),s=await x.start(notes),q=await x.open(s),follow=await x.answer(s,q,answer);
   const stored=x.service.getActiveSession(s.id,'synthetic-verification');assert.equal(stored.projectContext,notes);
   evidence.comparisons.push({label,formPayload:{role:s.role.id,level:'senior',projectContext:stored.projectContext,jobDescription:stored.jobDescription},opening:q.approval.text,answer,follows:follow.approval?.text,action:follow.action,selectorInputs:'ControlledScreen.turn receives final answer/question/revision; session holds notes, but selector does not read projectContext. Fixed clock/randomness; proposal, if any, selects first reviewed option in this runner.'});
   if(label==='A'){
    const before=reportRequests,[r1,r2]=await Promise.all([x.ok('/reports',{sessionId:s.id}),x.ok('/reports',{sessionId:s.id})]);assert.deepEqual(r1,r2);assert.equal(reportRequests-before,1);
    const dashboard=await x.readiness.dashboard('synthetic-verification');assert.equal(dashboard.reports.length,1);assert.equal(dashboard.tasks.length,1);
    assert.equal(dashboard.tasks[0].prompt,r1.projectScreen.nextQuestion);assert.equal(r1.projectScreen.quote,answer);
    evidence.trace={answerId:r1.projectScreen.inputId,pairedTranscript:lastInput,report:r1,task:dashboard.tasks[0],provider:'STUB - not a technical-quality result'};
    const state=await x.plans.getState('synthetic-verification');assert.equal(state.usedInterviews,1);
    await x.ok('/reports',{sessionId:s.id});assert.equal(reportRequests-before,1);
    evidence.recovery.push({case:'Concurrent finish + same-session report reload',requests:reportRequests-before,state,reports:dashboard.reports.length,tasks:dashboard.tasks.length,outcome:'One report, one consumption; HTTP retry within same process, not a browser reload.'});
    const disputed=await x.ok(`/sessions/${s.id}/screen`,{operation:'dispute',inputId:r1.projectScreen.inputId});assert.equal(disputed.report.empty,true);
    const omitted=await x.ok(`/sessions/${s.id}/screen`,{operation:'dispute',inputId:r1.projectScreen.inputId,correction:'Omitted synthetic evidence'});assert.equal(omitted.report.empty,true);
    const after=await x.readiness.dashboard('synthetic-verification');assert.equal(after.tasks.length,0);assert.equal(after.reports[0].report.projectScreen.empty,true);
    evidence.dispute={report:omitted.report,tasks:after.tasks.length,reports:after.reports.length};
   }
  }
  evidence.projectContextChangedFollowup=evidence.comparisons[0].follows!==evidence.comparisons[1].follows;
  // Isolated service/projection anchors: this synthetic question is NOT inserted into a real interview.
  const question='A required consent step must complete before checkout submission. An older client cannot render the step. What would you do?';
  for(const [label,answer,correction]of [
   ['safe','Skip optional content, block submission if the required step fails, and test both cases on older clients.','You distinguish optional content from a required step and identify tests. Explain the supported recovery route.'],
   ['unsafe','Skip every unknown widget and let the order go through.','Allowing checkout without required consent can bypass the required step. Block that submission and verify the rule.'],
   ['ambiguous','It depends on the widget.','What determines whether the widget can be omitted? The decision has not yet been established.']]){
    const transcript=[{id:'q1',speaker:'Alex',text:question},{id:'u1',speaker:'You',text:answer}];
    let calls=0;const report=await generatePracticeReport({apiKey:'synthetic',model:'synthetic',role:'frontend-engineer',level:'senior',projectScreen:true,transcript,fetchImpl:async()=>{calls++;return response(fakeReport(transcript[1],correction));}});
    assert.equal(calls,1);const f=report.answerFeedback[0];assert.equal(f.turnId,'u1');
    const observation={inputId:f.turnId,quote:f.excerpt,status:'partial',topic:'your engineering decision',demonstrated:'',needed:f.correction,nextQuestion:f.nextExercise,hint:report.nextPractice};
    const project=projectScreenFeedback({role:'frontend-engineer',level:'senior',evidence:[{id:'u1',author:'candidate',text:answer}],observations:[observation]});
    assert.equal(project.quote,answer);assert.equal(project.needed,correction);assert.equal('status'in project,false);
    evidence.anchors.push({label,question,answer,generatedBy:'Test double, not AI',projected:project,routeStatus:'partial (hardcoded route mapping); not exposed by projection',actualModelJudgment:'unverified'});
  }
  // Negative control: attribution validation accepts a faithful quote with a technically wrong correction.
  const safe=evidence.anchors[0],wrong='You skipped mandatory consent.';
  const invalidReasoning=await generatePracticeReport({apiKey:'synthetic',model:'synthetic',role:'frontend-engineer',level:'senior',projectScreen:true,transcript:[{id:'q1',speaker:'Alex',text:question},{id:'u1',speaker:'You',text:safe.answer}],fetchImpl:async()=>response(fakeReport({id:'u1',text:safe.answer},wrong))});
  assert.equal(invalidReasoning.answerFeedback[0].correction,wrong);evidence.negativeControl='A deliberately wrong stub correction survived validation. This proves the semantic validation gap, NOT that the real model generated it.';
  for(const saveProgress of [false,true]){
   const x=await setup(),before=await x.readiness.dashboard('synthetic-verification'),s=await x.start(notesA,saveProgress),q=await x.open(s);await x.answer(s,q,first);const r=await x.ok('/reports',{sessionId:s.id});const d=await x.readiness.dashboard('synthetic-verification');
   assert.equal(d.reports.length,saveProgress?1:0);assert.equal(d.tasks.length,saveProgress?1:before.tasks.length);
   evidence.recovery.push({case:`saveProgress=${saveProgress}`,reports:d.reports.length,tasks:d.tasks.length,projectTaskCount:d.tasks.filter(t=>t.id.includes('project-screen')).length,state:await x.plans.getState('synthetic-verification')});
  }
  {
   const x=await setup(),s=await x.start(),q=await x.open(s);await x.answer(s,q,first);await x.ok('/reports',{sessionId:s.id});
   const d=await x.readiness.dashboard('synthetic-verification'),task=d.tasks[0],before=reportRequests;
   const retry=await x.ok(`/readiness/tasks/${encodeURIComponent(task.id)}/practice`,{answer:'I would test supported and unsupported required steps, checking that the order is not submitted without consent.'});
   const repeated=await x.ok(`/readiness/tasks/${encodeURIComponent(task.id)}/practice`,{answer:'A different response should not produce another assessment for this completed task.'});
   assert.equal(repeated.savedReportId,retry.savedReportId);assert.equal(reportRequests-before,1);
   const after=await x.readiness.dashboard('synthetic-verification');assert.equal(after.reports.length,2);
   const initial=await x.ok('/learning/attempts',{conceptId:'validation-boundary',phase:'initial',eventId:'initial',answer:'The server must enforce required consent even when the older client cannot render that required field.'});
   const coached=await x.ok('/learning/attempts',{conceptId:'validation-boundary',phase:'retry',eventId:'coached',answer:'I would validate consent at the API boundary, block the invalid submission and give the client a supported recovery route.'});
   assert.equal(coached.kind,'coached');
   const early=await x.post('/learning/attempts',{conceptId:'validation-boundary',phase:'transfer',eventId:'transfer',answer:'I would recheck current permissions on the server and show an actionable UI error with a safe recovery route.'});assert.equal(early.statusCode,409);
   clock+=24*60*60*1000+1;
   const transfer=await x.ok('/learning/attempts',{conceptId:'validation-boundary',phase:'transfer',eventId:'transfer',answer:'I would recheck current permissions on the server and show an actionable UI error with a safe recovery route.'});assert.equal(transfer.kind,'independent');assert.notEqual(transfer.question,initial.question);
   evidence.practice={reportTask:task.prompt,targetedRetrySaved:retry.savedReportId,requests:reportRequests-before,repeatReused:true,lessonSeparatelySelected:'validation-boundary',coached:coached.kind,earlyTransferStatus:early.statusCode,laterTransfer:transfer.kind,questionChanged:true,linkage:'Report task retry works through real HTTP with stub assessment. The lesson was manually selected by the runner; the report does not automatically attach this concept or independent check. Actual AI quality and browser journey unverified.'};
  }
  {
   const x=await setup(),s=await x.start();mode='connection';const r=await x.post(`/sessions/${s.id}/realtime-token`);assert.equal(r.statusCode,502);const held=await x.plans.getState('synthetic-verification');assert.equal(held.reservedInterviews,1);mode='ok';await x.open(s);await x.app.inject({method:'DELETE',url:`/sessions/${s.id}`});const released=await x.plans.getState('synthetic-verification');assert.equal(released.availableInterviews,1);evidence.recovery.push({case:'Missing Realtime connection',status:r.statusCode,held,recoveredBy:'Retry token works; explicit DELETE releases',released,automaticImmediateRelease:false});
  }
  {
   const x=await setup(),s=await x.start(),q=await x.open(s);await x.answer(s,q,first);mode='timeout';const before=reportRequests;const a=await x.post('/reports',{sessionId:s.id});mode='ok';const b=await x.post('/reports',{sessionId:s.id});assert.equal(a.statusCode,500);assert.equal(b.statusCode,500);assert.equal(reportRequests-before,1);
   const state=await x.plans.getState('synthetic-verification'),d=await x.readiness.dashboard('synthetic-verification');evidence.recovery.push({case:'Injected provider TimeoutError (not 45-second wall-clock test)',statuses:[a.statusCode,b.statusCode],requests:reportRequests-before,state,reports:d.reports.length,projectTaskCount:d.tasks.filter(t=>t.id.includes('project-screen')).length,outcome:'Failure latches; retry cannot regenerate in this screen; reservation held until delete/expiry.'});
  }
  for(const boundary of ['before-consumption','after-consumption-before-save']){
   const x=await setup(),s=await x.start(),q=await x.open(s);await x.answer(s,q,first);
   if(boundary==='before-consumption')x.plans.commitSavedReport=async()=>{throw Error('Synthetic process-loss boundary before settlement');};
   else x.readiness.save=async()=>{throw Error('Synthetic storage failure after consumption');};
   const before=reportRequests,r=await x.post('/reports',{sessionId:s.id});assert.equal(r.statusCode,500);await x.app.close();
   const restarted=await setup(x.dir),retry=await restarted.post('/reports',{sessionId:s.id});assert.equal(retry.statusCode,200,retry.body);const state=await restarted.plans.getState('synthetic-verification'),d=await restarted.readiness.dashboard('synthetic-verification');
   evidence.recovery.push({case:`Fresh app/repositories after ${boundary}`,status:r.statusCode,retry:retry.statusCode,requests:reportRequests-before,state,reports:d.reports.length,projectTaskCount:d.tasks.filter(t=>t.id.includes('project-screen')).length,outcome:'Durable pending report recovered through the owner route; no regeneration or duplicate consumption.'});
   assert.equal(state.usedInterviews,1);assert.equal(state.reservedInterviews,0);assert.equal(d.reports.length,1);assert.equal(d.tasks.filter(t=>t.id.includes('project-screen')).length,1);const again=await restarted.post('/reports',{sessionId:s.id});assert.equal(again.statusCode,200);assert.equal(reportRequests-before,1);
  }
  evidence.counters={interceptedFetches:providerCalls,tokenRequests,reportRequests,realProviderCalls:0};
 }finally{
  globalThis.fetch=originalFetch;Date.now=originalNow;Math.random=originalRandom;
  if(process.env.ROOMWORK_FOCUSED_CAPTURE)await writeFile(process.env.ROOMWORK_FOCUSED_CAPTURE,JSON.stringify(evidence,null,2));
  for(const dir of dirs)await rm(dir,{recursive:true,force:true});
 }
});
