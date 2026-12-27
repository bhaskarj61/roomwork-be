import {applyFeedback,feedbackPublic,feedbackFilters,matchesFeedback,feedbackSummary,unavailableBusinessMetrics} from '../domain/product-feedback.js';
import {bookmarkSource,validBookmarks} from '../domain/bookmark-reference.js';
import {savedReportProjection} from './ordinary-report-service.js';
import {withdrawAnswerEvidence} from '../domain/report-evidence.js';
import { LearningRepository } from './learning-repository.js';
import { randomUUID } from 'node:crypto';
import { makePrepTasks, skillProfile } from '../domain/preparation.js';
const error = (message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
export class ReadinessRepository extends LearningRepository {
  account(data,user){return data.accounts[user]??={reports:[],tasks:[],target:{role:'frontend-engineer',interviewDate:'',dailyMinutes:20,timeZone:'UTC'}};}
  today(target){return new Intl.DateTimeFormat('en-CA',{timeZone:target.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
  recentGeneralQuestionIds(user,role){return this.update(data=>(data.accounts[user]?.reports??[]).filter(r=>r.role===role&&r.report.generalInterview===true).slice(-2).flatMap(r=>r.report.generalQuestionKeys??[]),user);}
  savedReport(user,id){return this.update(data=>structuredClone(data.accounts[user]?.reports.find(r=>r.id===id)??null),user);}
  pendingSavedReport(user,id){return this.update(data=>structuredClone(data.accounts[user]?.pendingReports?.[id]??null),user);}
  stageSavedReport(user,session,report,model,token){return this.update(data=>{
    const a=this.account(data,user);a.pendingReports??={};const old=a.pendingReports[session.id];
    if(old&&old.token!==token)throw error('This interview is already being processed.',409);
    return a.pendingReports[session.id]??={token,session:{id:session.id,role:session.role,level:session.level},report:savedReportProjection(report),model};
  },user);}
  clearPendingSavedReport(user,id,token){return this.update(data=>{const a=data.accounts[user];if(a?.pendingReports?.[id]?.token===token)delete a.pendingReports[id];},user);}
  recordInterview(user,session,status){return this.update(data=>{
    const a=this.account(data,user);a.interviews??=[];
    let record=a.interviews.find(r=>r.id===session.id);
    if(!record){if(a.interviews.length>=500)throw error('History is full. Delete saved progress before adding more.',409);record={id:session.id,createdAt:new Date().toISOString(),role:session.role,level:session.level};a.interviews.push(record);}
    record.status=a.reports.some(r=>r.id===session.id)?'ready':status;
    a.target.role=session.role;return record;
  },user);}
  save(user,session,report,model){return this.update(data=>{
    const a=this.account(data,user);const existing=a.reports.find(r=>r.id===session.id);if(existing)return existing;
    if(a.reports.length>=500)throw error('History is full. Delete saved progress before adding more.',409);
    const record={id:session.id,createdAt:new Date().toISOString(),role:session.role,level:session.level,rubricVersion:'readiness-v1',model,report:savedReportProjection(report)};
    a.reports.push(record);const interview=a.interviews?.find(r=>r.id===session.id);if(interview)interview.status='ready';a.target.role=session.role;a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));return record;
  },user);}
  bookmarks(user){return this.update(data=>structuredClone(validBookmarks(this.account(data,user))),user);}
  bookmark(user,ref,keep){return this.update(data=>{const a=this.account(data,user);validBookmarks(a);if(!bookmarkSource(a,ref))throw error('This saved answer is unavailable or has changed.',409);const same=b=>b.reportId===ref.reportId&&b.turnId===ref.turnId;a.bookmarks=a.bookmarks.filter(b=>!same(b));if(keep)a.bookmarks.push({reportId:ref.reportId,turnId:ref.turnId,version:ref.version,createdAt:new Date().toISOString()});return structuredClone(a.bookmarks);},user);}
  dashboard(user){return this.update(data=>{const a=this.account(data,user);a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));validBookmarks(a);const {pendingReports,...visible}=a;return {...visible,profile:skillProfile(a.reports,a.target.role)};},user);}
  flagReportEvidence(user,id,input){return this.update(data=>{
    const a=this.account(data,user),record=a.reports.find(r=>r.id===id);
    if(!record)throw error('Report not found.',404);
    record.evidenceCorrections??=[];
    const existing=record.evidenceCorrections.find(c=>c.eventId===input.eventId);
    if(existing){if(existing.turnId!==input.turnId||existing.correctedText!==input.correctedText)throw error('This request ID belongs to a different correction.',409);return record;}
    if(record.evidenceCorrections.length>=20)throw error('The correction limit for this report has been reached.',409);
    const original=record.originalReport??record.report;
    const source=original.projectScreen?.inputId===input.turnId?{excerpt:original.projectScreen.quote}:original.answerFeedback.find(f=>f.turnId===input.turnId);
    if(!source)throw error('Answer reference not found.',404);
    record.originalReport??=structuredClone(record.report);
    record.evidenceCorrections.push({...input,originalText:source.excerpt,source:'user-confirmed',createdAt:new Date().toISOString()});
    record.reportVersion=(record.reportVersion??1)+1;
    if(record.report.projectScreen){record.report.projectScreen={role:record.role,level:record.report.projectScreen.level,empty:true,heading:'No answers to review',notAssessed:['Coding','System design','Leadership'],displayCorrection:input.correctedText};a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));return record;}
    const oldReport=record.report;
    record.report=withdrawAnswerEvidence(record.report,input.turnId,input.correctedText);
    // Remove invalidated task history too: completion is not evidence after withdrawal.
    const retained=new Set(record.report.focusAreas.map(f=>f.title));
    a.tasks=a.tasks.filter(t=>!t.key?.startsWith(`${id}:focus:`)||retained.has(t.title));
    a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));return record;
  },user);}
  correctProjectScreen(user,id,report){return this.update(data=>{const record=this.account(data,user).reports.find(r=>r.id===id);if(!record)throw error('Report not found.',404);record.report.projectScreen=structuredClone(report);return record;},user);}
  target(user,target){return this.update(data=>{const a=this.account(data,user);a.target=target;a.tasks=makePrepTasks(a.reports,target,a.tasks,this.today(target));return a.target;},user);}
  task(user,id,changes){return this.update(data=>{const a=this.account(data,user);const task=a.tasks.find(t=>t.id===id);if(!task)throw error('Task not found.',404);if(typeof changes.completed==='boolean')task.completed=changes.completed;if(typeof changes.skipped==='boolean')task.skipped=changes.skipped;if(changes.date){task.date=changes.date;task.rescheduled=true;}return task;},user);}
  feedback(user,input){return this.update(data=>{const prior=data.feedback.find(f=>f.userId===user&&f.eventId===input.eventId);if(prior)return {id:prior.id};const recent=data.feedback.filter(f=>f.userId===user && Date.parse(f.createdAt)>Date.now()-3600000);if(recent.length>=10)throw error('Please wait before sending more feedback.',429);
    if(input.reportId && !this.account(data,user).reports.some(r=>r.id===input.reportId))throw error('Report not found.',404);
    const existing=data.feedback.find(f=>f.userId===user&&f.eventId===input.eventId);if(existing)return {id:existing.id};
    const f={...input,id:randomUUID(),userId:user,status:'new',createdAt:new Date().toISOString()};data.feedback.push(f);return {id:f.id};},user);}
  productFeedback(user,input,context){return this.update(data=>applyFeedback(data,user,input,context),user);}
  feedbackResponse(user,eventId){return this.update(data=>{const row=data.feedback.find(f=>f.userId===user&&f.eventId===eventId);return row?feedbackPublic(row):null;},user);}
  feedbackInbox(query){const filters=feedbackFilters(query);return this.update(data=>{const rows=data.feedback.filter(r=>matchesFeedback(r,filters)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));return {filters,summary:feedbackSummary(rows),rows:rows.slice((filters.page-1)*filters.limit,filters.page*filters.limit).map(feedbackPublic),business:unavailableBusinessMetrics()};});}
  practice(user,id){return this.update(data=>{
    const a=this.account(data,user); const existing=a.reports.find(r=>r.id===`drill:${id}`);if(existing)return {existing};
    const task=a.tasks.find(t=>t.id===id);if(!task)throw error('Task not found.',404);
    a.practiceAttempts??=[];const now=Date.now();a.practiceAttempts=a.practiceAttempts.filter(t=>(t.time ?? t)>now-86400000);
    if(a.practiceAttempts.length>=3)throw error('Your three daily text assessments have been used. Continue with your saved tasks.',429);
    const attemptId=randomUUID();a.practiceAttempts.push({id:attemptId,time:now});return {task,role:a.target.role,attemptId};
  },user);}
  releasePractice(user,id){return this.update(data=>{const a=this.account(data,user);a.practiceAttempts=(a.practiceAttempts??[]).filter(t=>t.id!==id);},user);}
  admin(){return this.update(data=>data.feedback.map(({userId,eventId,...f})=>f).reverse());}
  status(id,status){return this.update(data=>{const f=data.feedback.find(f=>f.id===id);if(!f)throw error('Feedback not found.',404);f.status=status;return {id,status};});}
  delete(user){return this.update(data=>{delete data.accounts[user];data.feedback=data.feedback.filter(f=>f.userId!==user);return {deleted:true};},user);}
}
