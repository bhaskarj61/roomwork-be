import {hostname} from 'node:os';
const failure=(message,statusCode)=>Object.assign(new Error(message),{statusCode});
const currentEvidence=(report,reservation)=>{
 if(!report.projectScreen||!reservation.reportRecovery.excludedIds?.includes(report.projectScreen.inputId))return report;
 return {...report,projectScreen:{role:report.projectScreen.role,level:report.projectScreen.level,empty:true,heading:'No answers to review',notAssessed:['Coding','System design','Leadership']}};
};
const workerGone=worker=>{
 if(!worker||worker.host!==hostname()||!Number.isInteger(worker.pid))return false;
 try{process.kill(worker.pid,0);return false;}catch(e){return e.code==='ESRCH';}
};
/** Saved report recovery never calls a model and never trusts client failure claims. */
export class SavedReportSettlement {
 constructor(plans,readiness){this.plans=plans;this.readiness=readiness;}
 async reservation(user,id){return (await this.plans.savedReservations(user,id))[0]??null;}
 async begin(user,id){return this.plans.beginSavedReport(user,id);}
 async result(user,id){
  const record=await this.readiness.savedReport(user,id);
  if(!record)throw failure('Interview report is no longer available.',410);
  const reservation=await this.reservation(user,id);
  const report=reservation?.reportRecovery?currentEvidence(record.report,reservation):record.report;
  if(report!==record.report)await this.readiness.correctProjectScreen(user,id,report.projectScreen);
  return {...report,savedReportId:record.id,planState:await this.plans.getState(user)};
 }
 async recover(user,id){
  let r=await this.reservation(user,id);if(!r?.reportRecovery)return null;
  const token=r.reportRecovery.token;
  if(r.reportRecovery.state==='published')return this.result(user,id);
  const saved=await this.readiness.savedReport(user,id);
  const pending=await this.readiness.pendingSavedReport(user,id);
  if(r.status==='consumed'){
   if(saved){await this.plans.publishSavedReport(user,id,token);await this.readiness.clearPendingSavedReport(user,id,token);return this.result(user,id);}
   if(pending?.token===token){await this.readiness.save(user,pending.session,currentEvidence(pending.report,r),pending.model);await this.plans.publishSavedReport(user,id,token);await this.readiness.clearPendingSavedReport(user,id,token);return this.result(user,id);}
   throw failure('Interview report is no longer available.',410);
  }
  if(r.status==='released'||Date.parse(r.expiresAt)<=Date.now()){
   await this.plans.abandonSavedReport(user,id,token);await this.readiness.clearPendingSavedReport(user,id,token);
   throw failure('This interview no longer has an active allowance.',410);
  }
  if(pending?.token===token){
   await this.plans.commitSavedReport(user,id,token);return this.recover(user,id);
  }
  if(workerGone(r.reportRecovery.worker)){
   await this.plans.abandonSavedReport(user,id,token);
   throw failure('This interview no longer has an active allowance.',410);
  }
  // A different worker may still be generating. Fail closed until the existing
  // reservation expires; never buy a second generation on a recovery request.
  throw failure('Your interview feedback is still being processed.',503);
 }
 async commit(user,session,report,model,token,completionToken){
  if(Boolean(this.plans.pool)!==Boolean(this.readiness.pool)){
   await this.plans.abandonSavedReport(user,session.id,token);
   throw failure('Saved report stores must share a database transaction.',503);
  }
  if(this.plans.atomicSavedReport){
   try{
    await this.plans.atomicSavedReport(this.readiness,user,async(plans,ready)=>{
     const current=(await plans.savedReservations(user,session.id))[0];
     token??=current?.reportRecovery?.token;
     if(current?.status==='consumed'){
      if(!await ready.savedReport(user,session.id))throw failure('Interview report is no longer available.',410);
      return;
     }
     await plans.commitSavedReport(user,session.id,token);
     await ready.save(user,session,currentEvidence(report,current),model);
     await plans.publishSavedReport(user,session.id,token);
     if(completionToken)await plans.finishReportAttempt(user,session.id,completionToken,{state:'completed',saved:true});
    });
   }catch(error){
    // COMMIT may have succeeded even when the transport reports an error.
    // Authoritative reads must succeed before any compensating transition.
    const r=await this.reservation(user,session.id);
    if(r?.status==='consumed')return this.result(user,session.id);
    if(r?.reportRecovery?.token===token&&r.status==='reserved')await this.plans.abandonSavedReport(user,session.id,token);
    throw error;
   }
   return this.result(user,session.id);
  }
  const current=await this.reservation(user,session.id);token??=current?.reportRecovery?.token;
  if(current?.reportRecovery?.token!==token||current.status==='released')throw failure('This interview no longer has an active allowance.',409);
  if(current?.reportRecovery?.state==='published')return this.result(user,session.id);
  try{await this.readiness.stageSavedReport(user,session,report,model,token);}
  catch(error){
   // A rename may have committed despite its caller's error. Re-read, don't guess.
   const pending=await this.readiness.pendingSavedReport(user,session.id);
   if(pending?.token!==token){await this.plans.abandonSavedReport(user,session.id,token);throw error;}
  }
  const result=await this.recover(user,session.id);if(completionToken)await this.plans.finishReportAttempt(user,session.id,completionToken,{state:'completed',saved:true});return result;
 }
 async account(user){
  for(const r of await this.plans.savedReservations(user)){
   if(!r.reportRecovery||r.reportRecovery.state==='published')continue;
   try{await this.recover(user,r.sessionId);}catch(e){if(![410,503].includes(e.statusCode))throw e;}
  }
 }
}
