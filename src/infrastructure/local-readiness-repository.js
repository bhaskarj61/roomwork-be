import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { makePrepTasks, skillProfile } from '../domain/preparation.js';
const error = (message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
export class LocalReadinessRepository {
  #queue=Promise.resolve();
  constructor(file){this.file=resolve(file);}
  async update(fn){
    const next=this.#queue.then(async()=>{
      let data; try{data=JSON.parse(await readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;data={schemaVersion:1,accounts:{},feedback:[]};}
      const result=await fn(data);
      await mkdir(dirname(this.file),{recursive:true,mode:0o700}); const temp=`${this.file}.${randomUUID()}.tmp`;
      await writeFile(temp,JSON.stringify(data),{mode:0o600}); await rename(temp,this.file); return result;
    });this.#queue=next.catch(()=>{});return next;
  }
  account(data,user){return data.accounts[user]??={reports:[],tasks:[],target:{role:'frontend-engineer',interviewDate:'',dailyMinutes:20,timeZone:'UTC'}};}
  today(target){return new Intl.DateTimeFormat('en-CA',{timeZone:target.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
  recordInterview(user,session,status){return this.update(data=>{
    const a=this.account(data,user);a.interviews??=[];
    let record=a.interviews.find(r=>r.id===session.id);
    if(!record){if(a.interviews.length>=500)throw error('History is full. Delete saved progress before adding more.',409);record={id:session.id,createdAt:new Date().toISOString(),role:session.role,level:session.level};a.interviews.push(record);}
    record.status=a.reports.some(r=>r.id===session.id)?'ready':status;
    a.target.role=session.role;return record;
  });}
  save(user,session,report,model){return this.update(data=>{
    const a=this.account(data,user);const existing=a.reports.find(r=>r.id===session.id);if(existing)return existing;
    if(a.reports.length>=500)throw error('History is full. Delete saved progress before adding more.',409);
    const record={id:session.id,createdAt:new Date().toISOString(),role:session.role,level:session.level,rubricVersion:'readiness-v1',model,report:structuredClone(report)};
    a.reports.push(record);const interview=a.interviews?.find(r=>r.id===session.id);if(interview)interview.status='ready';a.target.role=session.role;a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));return record;
  });}
  dashboard(user){return this.update(data=>{const a=this.account(data,user);a.tasks=makePrepTasks(a.reports,a.target,a.tasks,this.today(a.target));return {...a,profile:skillProfile(a.reports,a.target.role)};});}
  target(user,target){return this.update(data=>{const a=this.account(data,user);a.target=target;a.tasks=makePrepTasks(a.reports,target,a.tasks,this.today(target));return a.target;});}
  task(user,id,changes){return this.update(data=>{const a=this.account(data,user);const task=a.tasks.find(t=>t.id===id);if(!task)throw error('Task not found.',404);if(typeof changes.completed==='boolean')task.completed=changes.completed;if(changes.date){task.date=changes.date;task.rescheduled=true;}return task;});}
  feedback(user,input){return this.update(data=>{const recent=data.feedback.filter(f=>f.userId===user && Date.parse(f.createdAt)>Date.now()-3600000);if(recent.length>=10)throw error('Please wait before sending more feedback.',429);
    if(input.reportId && !this.account(data,user).reports.some(r=>r.id===input.reportId))throw error('Report not found.',404);
    const existing=data.feedback.find(f=>f.userId===user&&f.eventId===input.eventId);if(existing)return {id:existing.id};
    const f={...input,id:randomUUID(),userId:user,status:'new',createdAt:new Date().toISOString()};data.feedback.push(f);return {id:f.id};});}
  practice(user,id){return this.update(data=>{
    const a=this.account(data,user); const existing=a.reports.find(r=>r.id===`drill:${id}`);if(existing)return {existing};
    const task=a.tasks.find(t=>t.id===id);if(!task)throw error('Task not found.',404);
    a.practiceAttempts??=[];const now=Date.now();a.practiceAttempts=a.practiceAttempts.filter(t=>(t.time ?? t)>now-86400000);
    if(a.practiceAttempts.length>=3)throw error('Your three daily text assessments have been used. Continue with your saved tasks.',429);
    const attemptId=randomUUID();a.practiceAttempts.push({id:attemptId,time:now});return {task,role:a.target.role,attemptId};
  });}
  releasePractice(user,id){return this.update(data=>{const a=this.account(data,user);a.practiceAttempts=(a.practiceAttempts??[]).filter(t=>t.id!==id);});}
  admin(){return this.update(data=>data.feedback.map(({userId,eventId,...f})=>f).reverse());}
  status(id,status){return this.update(data=>{const f=data.feedback.find(f=>f.id===id);if(!f)throw error('Feedback not found.',404);f.status=status;return {id,status};});}
  delete(user){return this.update(data=>{delete data.accounts[user];data.feedback=data.feedback.filter(f=>f.userId!==user);return {deleted:true};});}
}
