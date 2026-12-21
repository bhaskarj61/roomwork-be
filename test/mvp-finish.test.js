import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generatePracticeReport} from '../src/application/report-service.js';
import {LocalReadinessRepository} from '../src/infrastructure/local-readiness-repository.js';
import {InterviewService} from '../src/application/interview-service.js';
import {MemorySessionRepository} from '../src/infrastructure/memory-session-repository.js';
import {QUESTION_BANK} from '../src/domain/question-bank.js';
import {questionAssociations} from '../src/domain/question-association.js';
import {withdrawAnswerEvidence} from '../src/domain/report-evidence.js';
import {InterviewDirector} from '../src/application/interview-director.js';
const captures=[];
function report(){return {sessionSummary:'Two independent answers.',evidenceLevel:'useful',skillAssessment:{technical:{rating:4,evidence:'First',nextStep:'Review',evidenceTurnIds:['u1']},reasoning:{rating:3,evidence:'Second',nextStep:'Review',evidenceTurnIds:['u2']},communication:{rating:3,evidence:'Both',nextStep:'Review',evidenceTurnIds:['u1','u2']}},answerFeedback:[{turnId:'u1',excerpt:'We wait for the lock.',correction:'State the failure case.',improvedAnswer:'Next I would test a conflicting update.',nextExercise:'Test contention.'},{turnId:'u2',excerpt:'I tested successful submissions.',correction:'State the missing check.',improvedAnswer:'I tested the success path. Next I would test retries.',nextExercise:'Test retries.'}],strengths:[{title:'Success path',evidence:'I tested successful submissions.',whyItHelps:'A known case.',evidenceTurnIds:['u2']}],focusAreas:[{title:'Contention',evidence:'We wait for the lock.',whatToImprove:'Show contention behavior.',tryNext:'Check two updates.',practicePrompt:'What if both update?',evidenceTurnIds:['u1']},{title:'Retry checks',evidence:'I tested successful submissions.',whatToImprove:'Check repeats.',tryNext:'Check repeated taps.',practicePrompt:'What if a tap repeats?',evidenceTurnIds:['u2']}],topicCoverage:[{topicId:'project',assessed:true,evidenceTurnIds:['u1']},{topicId:'scenario',assessed:true,evidenceTurnIds:['u2']}],nextPractice:'Check two updates.'};}
for(const chatter of ['Take your time.','The connection is restored.','Could you repeat your answer?','Can you clarify your answer?','What do you mean?'])test('report attributes complete answers to substantive question across '+chatter,async()=>{
 let calls=0,input;
 const transcript=[{id:'q1',speaker:'Alex',text:'How do you avoid conflicting updates?'},{id:'chatter',speaker:'Alex',text:chatter},{id:'u1',speaker:'You',text:'We wait for the lock.'},{id:'q2',speaker:'Alex',text:'How did you check submissions?'},{id:'u2',speaker:'You',text:'I tested successful submissions.'}];
 const result=await generatePracticeReport({apiKey:'offline',model:'unchanged-test-model',level:'Senior',transcript,fetchImpl:async(url,options)=>{calls++;input=JSON.parse(options.body);return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(report())}]}]});}});
 assert.equal(calls,1);assert.equal(result.answerFeedback[0].question,transcript[0].text);assert.equal(result.answerFeedback[1].question,transcript[3].text);
 assert.match(input.instructions,/Credit the successful/);assert.match(input.instructions,/unperformed checks/);
 captures.push({condition:'actual report function; scripted provider; no external calls',transcript,result});
});
test('interrupted partial question never establishes attribution, multipart answer retains prior question',()=>{
 const pairs=questionAssociations([{id:'q',speaker:'Alex',text:'How do updates commit?'},{speaker:'Alex',quality:'interrupted',text:'How do you retry…'},{id:'a',speaker:'You',text:'We commit atomically.'},{id:'b',speaker:'You',text:'And test contention.'}]);assert.equal(pairs.get('a').id,'q');assert.equal(pairs.get('b').id,'q');assert.equal(questionAssociations([{id:'x',speaker:'You',text:'Unknown older answer'}]).size,0);
});
test('save-off withdraws only disputed evidence, never scores corrected words',()=>{
 const updated=withdrawAnswerEvidence(report(),'u1','I only reviewed the tests.');assert.deepEqual(updated.answerFeedback.map(x=>x.turnId),['u2']);assert.equal(updated.skillAssessment.technical.rating,null);assert.equal(updated.skillAssessment.communication.rating,null);assert.equal(updated.skillAssessment.reasoning.rating,3);assert.equal(updated.strengths.length,1);assert.equal(updated.focusAreas.length,1);assert.equal(updated.nextPractice,'Check repeated taps.');assert.equal(updated.evidenceEdits[0].status,'unassessed');
});
test('saved dispute preserves independent report/history/tasks after reload; A cannot edit B',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'mvp-dispute-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'readiness.json'),r=new LocalReadinessRepository(file);
 await r.save('A',{id:'s',role:'frontend-engineer',level:'senior'},report(),'offline');await assert.rejects(r.flagReportEvidence('B','s',{turnId:'u1',correctedText:'Omit',eventId:'b'}),{statusCode:404});
 await r.flagReportEvidence('A','s',{turnId:'u1',correctedText:'Omit this answer',eventId:'a'});const dashboard=await new LocalReadinessRepository(file).dashboard('A');
 assert.equal(dashboard.reports[0].report.answerFeedback[0].turnId,'u2');assert.equal(dashboard.profile.skills.find(s=>s.id==='reasoning').score,60);assert.ok(!dashboard.tasks.some(x=>x.title==='Contention'));assert.ok(dashboard.tasks.some(x=>x.title==='Retry checks'));
});
test('six saved comparable sessions rotate proven delivered keys across restart; account role deletion isolation',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'mvp-variety-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'readiness.json');let readiness=new LocalReadinessRepository(file),service=new InterviewService(new MemorySessionRepository());const original=Math.random;Math.random=()=>0;t.after(()=>Math.random=original);const runs=[];
 for(let i=0;i<6;i++){
  if(i===3){readiness=new LocalReadinessRepository(file);service=new InterviewService(new MemorySessionRepository());}
  const recent=await readiness.recentGeneralQuestionIds('A','frontend-engineer');const s=service.start({userId:'A',role:'frontend-engineer',level:'Senior',ordinary:true,projectContext:'A design system project',deliveredQuestionIds:recent});
  const selected=s.questions.filter(q=>q.questionKey),r=report();r.generalInterview=true;
  // Delivery is explicitly simulated using exact plan text; never infer from plan alone.
  const actual=selected.map(q=>({speaker:'Alex',text:q.prompt,quality:'reliable'}));r.generalQuestionKeys=actual.flatMap(t=>Object.values(QUESTION_BANK['frontend-engineer']).flat().filter(q=>q.prompt===t.text).map(q=>q.questionKey));
  await readiness.save('A',{id:s.id,role:'frontend-engineer',level:'senior'},r,'offline');runs.push({recent,planned:selected,simulatedDelivered:actual,savedKeys:r.generalQuestionKeys});
 }
 assert.notDeepEqual(runs[0].savedKeys,runs[1].savedKeys);assert.notDeepEqual(runs[2].savedKeys,runs[3].savedKeys);
 assert.deepEqual(await readiness.recentGeneralQuestionIds('B','frontend-engineer'),[]);assert.deepEqual(await readiness.recentGeneralQuestionIds('A','backend-engineer'),[]);
 await readiness.delete('A');assert.deepEqual(await readiness.recentGeneralQuestionIds('A','frontend-engineer'),[]);captures.push({condition:'simulated exact delivery, not live model variety',runs});
});
test('nine role/level pairs and both caps retain content breadth, reviewer/builder and identity recovery',()=>{
 for(const role of ['frontend-engineer','backend-engineer','fullstack-engineer'])for(const level of ['Early career · 0–2 years','Mid-level · 3–5 years','Senior · 6+ years']){
  for(const duration of [240,900]){
   const service=new InterviewService(new MemorySessionRepository());const s=service.start({userId:'synthetic',role,level,ordinary:true,projectContext:'Nora\nProject: Loan form restores drafts.\nProject: Maps app synchronises offline.'});let now=0;
   const d=new InterviewDirector({now:()=>now});d.start({...service.getActiveSession(s.id,'synthetic'),maxDurationSeconds:duration});assert.equal(d.activate(s.id,'synthetic').remainingSeconds,duration);
   const correction=d.turn(s.id,'synthetic',{eventId:'identity',text:'Nora, she is my name. What are you saying?'});assert.match(correction.instruction,/Discard the mistaken/);assert.doesNotMatch(correction.instruction,/Nora/);
   const exchanges=[];
   for(const [i,text] of ['My team built it. I only wrote tests.','I personally implemented the renderer and checked keyboard navigation.','I would wait for the API response.'].entries()){
    now+=duration*1000*.2;const response=d.turn(s.id,'synthetic',{eventId:'answer-'+i,text});assert.equal(response.complete,false);exchanges.push({candidate:text,director:response});
   }
   now=duration*1000;assert.equal(d.state(s.id,'synthetic').complete,true);captures.push({condition:'actual service/director; planned and instructed questions, not live delivery',role,level,duration,selectedProject:'Loan form',plan:s.questions,exchanges});
  }
 }
});
test('identity correction and mistaken premise are absent from report input; later genuine answer retained',async()=>{
 const transcript=[{id:'q0',speaker:'Alex',text:'What did the Nora project do?'},{id:'identity',speaker:'You',text:'Nora, she is my name. What are you saying?'},{id:'q1',speaker:'Alex',text:'How do you avoid conflicting updates?'},{id:'u1',speaker:'You',text:'We wait for the lock.'},{id:'q2',speaker:'Alex',text:'How did you check submissions?'},{id:'u2',speaker:'You',text:'I tested successful submissions.'}];
 await generatePracticeReport({apiKey:'offline',model:'unchanged-test-model',level:'Senior',transcript,fetchImpl:async(url,options)=>{const body=JSON.parse(options.body),sent=JSON.parse(body.input[0].content[0].text);assert.ok(!sent.some(t=>/Nora/.test(t.text)));assert.ok(sent.some(t=>t.text==='We wait for the lock.'));return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(report())}]}]});}});
});
test.after(async()=>{if(process.env.MVP_FINISH_CAPTURE){await mkdir(process.env.MVP_FINISH_CAPTURE,{recursive:true});await writeFile(join(process.env.MVP_FINISH_CAPTURE,'report-and-variety-exchanges.json'),JSON.stringify(captures,null,2));}});
