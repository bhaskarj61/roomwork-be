import {randomUUID} from 'node:crypto';
// Durable, post-terminal metadata only. No transcript, provider prose or resume.
const denied=()=>Object.assign(new Error('Interview not found.'),{statusCode:404});
export function beginReportAttempt(data,user,id,saveProgress){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);if(!r)throw denied();
 if(r.reportCompletion)return {claimed:false,...structuredClone(r.reportCompletion)};
 if(r.status!=='reserved'||Date.parse(r.expiresAt)<=Date.now())throw Object.assign(new Error('This interview no longer has an active allowance.'),{statusCode:409});
 r.reportCompletion={token:randomUUID(),supportReference:'RW-'+randomUUID(),state:'pending',saveProgress:Boolean(saveProgress)};
 return {claimed:true,...structuredClone(r.reportCompletion)};
}
export function finishReportAttempt(data,user,id,token,{state,reason='NONE',saved=false}){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);if(!r||r.reportCompletion?.token!==token)throw denied();
 if(r.reportCompletion.state!=='pending')return structuredClone(r.reportCompletion);
 if(['failed','neutral'].includes(state)){
  if(r.status==='consumed')throw Object.assign(new Error('Interview feedback settlement is pending.'),{statusCode:503});
  if(r.status==='reserved'){r.status='released';r.releasedAt=new Date().toISOString();data.ledger.push({id:randomUUID(),userId:user,sessionId:id,planId:r.planId,event:'interview_released',createdAt:r.releasedAt});}
  if(r.reportRecovery)r.reportRecovery.state=saved?'published':'released';
 }else if(state==='completed'&&r.status!=='consumed')throw Object.assign(new Error('Interview feedback settlement is pending.'),{statusCode:503});
 r.reportCompletion={...r.reportCompletion,state,reason,saved,settledAt:new Date().toISOString()};return structuredClone(r.reportCompletion);
}
export class ReportCompletion {
 constructor(plans,ready,savedReports){this.plans=plans;this.ready=ready;this.savedReports=savedReports;}
 async begin(user,session){return this.plans.beginReportAttempt(user,session.id,session.saveProgress);}
 async transaction(user,fn){return this.plans.atomicSavedReport?this.plans.atomicSavedReport(this.ready,user,fn):fn(this.plans,this.ready);}
 async status(user,id){
  const [initial]=await this.plans.savedReservations(user,id);
  if(!initial)throw denied();
  // Recovery can open its own transaction. Complete it before acquiring the owner lock.
  if(initial.reportCompletion?.saveProgress && ['committed','published'].includes(initial.reportRecovery?.state)){
   try{await this.savedReports.recover(user,id);}catch(e){if(![410,503].includes(e.statusCode))throw e;}
  }
  // Never combine a pre-commit report lookup with a post-commit credit.
  return this.transaction(user,async(plans,ready)=>{
   const planState=await plans.getState(user);
   const [r]=await plans.savedReservations(user,id);
   if(!r)throw denied();
   const c=r.reportCompletion;
   const saved=c?.saveProgress===true?await ready.savedReport(user,id):null;
   const savedReportId=saved?.id===id?id:null;
   const state=savedReportId?'recovered':c?.state==='pending'&&r.status!=='reserved'?'unavailable':c?.state??'unavailable';
   return {state,saveProgress:c?.saveProgress??false,savedReportId,creditState:r.status==='released'?'released':r.status==='consumed'?'consumed':'pending',supportReference:c?.supportReference??null,planState};
  });
 }
 async settle(user,session,report,token){
  const neutral=report.qualityReportVersion===1&&report.coverage?.assessed===0;
  if(!neutral&&session.saveProgress)return this.savedReports.commit(user,session,report,undefined,undefined,token);
  try{
   await this.transaction(user,async(plans,ready)=>{
    const r=(await plans.savedReservations(user,session.id))[0];if(r.reportCompletion?.state!=='pending')return;
    if(neutral&&session.saveProgress)await ready.save(user,session,report,report.model);
    if(!neutral&&!await plans.consumeTrial(user,session.id))throw Object.assign(new Error('Interview allowance could not be confirmed.'),{statusCode:409});
    await plans.finishReportAttempt(user,session.id,token,{state:neutral?'neutral':'completed',saved:neutral&&session.saveProgress});
   });
  }catch(e){
   // A lost COMMIT response must be reconciled, never refunded blindly.
   const s=await this.status(user,session.id);if(!['recovered','completed','neutral'].includes(s.state))throw e;
  }
  return {...report,savedReportId:neutral&&session.saveProgress?session.id:null,completion:await this.status(user,session.id),planState:await this.plans.getState(user)};
 }
 async fail(user,id,token,reason){
  await this.transaction(user,async(plans,ready)=>{
   const r=(await plans.savedReservations(user,id))[0];if(!r||r.reportCompletion?.token!==token||r.reportCompletion.state!=='pending')return;
   if(r.status==='consumed'||await ready.savedReport(user,id)||await ready.pendingSavedReport(user,id))return;
   await plans.finishReportAttempt(user,id,token,{state:'failed',reason});
  });
  return this.status(user,id);
 }
}
