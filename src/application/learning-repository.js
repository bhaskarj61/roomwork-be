import {randomUUID,createHash} from 'node:crypto';
import {LESSONS,DRILLS,LEARNING_VERSION} from '../domain/learning-catalog.js';
import { learningAssessment, LEARNING_RUBRIC_VERSION } from '../domain/learning-assessment.js';
const fail=(message,statusCode=400)=>{throw Object.assign(new Error(message),{statusCode});};
const timestamp=()=>new Date().toISOString();
export class LearningRepository {
 learningAccount(data,user){const a=this.account(data,user);a.learning??={attempts:[],lessons:{},projects:[]};return a.learning;}
 learning(user){return this.update(data=>{const l=this.learningAccount(data,user);return {...l,catalog:LESSONS.map(({explanation,example,misconception,tradeoff,hint,transfer,...lesson})=>lesson),drills:DRILLS};},user);}
 lesson(user,id){return this.update(data=>{
  const l=this.learningAccount(data,user),lesson=LESSONS.find(c=>c.id===id);if(!lesson)fail('Lesson not found.',404);
  const started=l.attempts.some(a=>a.conceptId===id&&a.phase==='initial');
  const {explanation,example,misconception,tradeoff,hint,transfer,...preview}=lesson;
  const ready=l.lessons[id]?.reviewAt&&Date.now()>=Date.parse(l.lessons[id].reviewAt)&&!l.attempts.some(a=>a.conceptId===id&&a.phase==='transfer');
  const visible=started?{...lesson,transfer:ready?lesson.transfer:undefined}:preview;
  return {lesson:visible,unlocked:started,progress:l.lessons[id]??null,attempts:l.attempts.filter(a=>a.conceptId===id)};
 },user);}
 submitLearning(user,input){return this.update(data=>{
  const l=this.learningAccount(data,user);const lesson=LESSONS.find(c=>c.id===input.conceptId),drill=DRILLS.find(d=>d.id===input.conceptId);
  if(!lesson&&!drill)fail('Exercise not found.',404);
  if((lesson&&input.phase==='drill')||(drill&&input.phase!=='drill'))fail('Invalid exercise phase.');
  const fingerprint=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const previous=l.attempts.find(a=>a.eventId===input.eventId);
  if(previous){if(previous.fingerprint!==fingerprint)fail('This submission ID belongs to a different answer.',409);return previous;}
  if(l.attempts.length>=500)fail('Practice history is full. Manage your saved data before continuing.',409);
  const attempts=l.attempts.filter(a=>a.conceptId===input.conceptId);
  if(lesson&&input.phase!=='initial'&&!attempts.some(a=>a.phase==='initial'))fail('Give your own initial answer before opening coaching.',409);
  if(input.phase==='transfer'){
   const due=l.lessons[input.conceptId]?.reviewAt;
   if(!due||Date.now()<Date.parse(due))fail('Independent reassessment opens the day after your coached attempt.',409);
   if(attempts.some(a=>a.phase==='transfer'))fail('This transfer question has already been attempted. Review the saved evidence.',409);
  }
  if(input.phase==='initial'&&attempts.some(a=>a.phase==='initial'))fail('Your original answer is preserved. Use the coached retry.',409);
  if(input.phase==='retry'&&attempts.filter(a=>a.phase==='retry').length>=2)fail('Two coached retries are included for this lesson.',429);
  const question=drill?.prompt??(input.phase==='transfer'?lesson.transfer:lesson.question);
  const record={id:randomUUID(),eventId:input.eventId,fingerprint,conceptId:input.conceptId,question,questionId:`${input.conceptId}:${input.phase}:v1`,answer:input.answer,phase:input.phase,kind:input.phase==='retry'?'coached':'independent',version:LEARNING_VERSION,rubricVersion:LEARNING_RUBRIC_VERSION,difficulty:'standard',createdAt:timestamp(),status:'submitted',selfRating:input.selfRating??null};
  l.attempts.push(record);
  const state=l.lessons[input.conceptId]??={version:LEARNING_VERSION};
  state.status=input.phase==='retry'?'practised_coached':'awaiting_assessment';
  if(input.phase==='retry')state.reviewAt=new Date(Date.now()+86400000).toISOString();
  // Submission/completion is not mastery. Only reviewed independent evidence can change this.
  return record;
 },user);}
 reserveLearningAssessment(user,id){return this.update(data=>{
  const l=this.learningAccount(data,user),a=l.attempts.find(a=>a.id===id);if(!a)fail('Attempt not found.',404);
  if(a.report)return {attempt:a,cached:true};
  if(a.status==='evaluating'&&Date.parse(a.assessmentReservedAt)>Date.now()-120000)fail('Your answer is already being assessed. Refresh shortly.',409);
  const active=l.attempts.filter(a=>a.assessmentReservedAt&&Date.parse(a.assessmentReservedAt)>Date.now()-86400000);
  if(active.length>=3&&!active.some(item=>item.id===a.id))fail('Three AI text assessments per day are included. Your answer is saved; return tomorrow.',429);
  a.assessmentReservedAt=timestamp();a.status='evaluating';return {attempt:a,cached:false};
 },user);}
 finishLearningAssessment(user,id,report){return this.update(data=>{
  const l=this.learningAccount(data,user),a=l.attempts.find(a=>a.id===id);if(!a)fail('Attempt not found.',404);
  if(a.report)return a;
  a.report=structuredClone(report);a.status='evaluated';a.evaluatedAt=timestamp();
  a.assessment=learningAssessment(a,report,l.attempts);
  const state=l.lessons[a.conceptId]??={version:LEARNING_VERSION};
  state.status=a.assessment.status==='demonstrated_transfer'?'demonstrated_transfer':a.kind==='coached'?'practised_coached':a.assessment.score===null?'not_assessed':'assessed_independent';
  state.lastAssessment=a.assessment;
  // Deliberately no "mastered" inference from a broad report rating.
  return a;
 },user);}
 failLearningAssessment(user,id){return this.update(data=>{const a=this.learningAccount(data,user).attempts.find(a=>a.id===id);if(a&&!a.report){a.status='assessment_failed';delete a.assessmentReservedAt;}},user);}
 project(user,input){return this.update(data=>{
  const l=this.learningAccount(data,user);let p=l.projects.find(p=>p.id===input.id);
  if(input.id&&!p)fail('Project not found.',404);
  if(!p){if(l.projects.length>=10)fail('Up to ten saved projects are supported.',409);p={id:randomUUID(),createdAt:timestamp()};l.projects.push(p);}
  Object.assign(p,{title:input.title,facts:input.facts,level:input.level,approved:true,source:'candidate-confirmed',updatedAt:timestamp()});return p;
 },user);}
 deleteProject(user,id){return this.update(data=>{const l=this.learningAccount(data,user);if(!l.projects.some(p=>p.id===id))fail('Project not found.',404);l.projects=l.projects.filter(p=>p.id!==id);return {deleted:true};},user);}
}
