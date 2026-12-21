import {randomUUID} from 'node:crypto';
import {hostname} from 'node:os';
const denied=()=>Object.assign(new Error('This interview no longer has an active allowance.'),{statusCode:409});
export function beginSavedReport(data,user,id){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);
 if(!r||r.status!=='reserved'||Date.parse(r.expiresAt)<=Date.now())throw denied();
 if(r.reportRecovery&&r.reportRecovery.state!=='retryable')throw Object.assign(new Error('Your interview feedback is still being processed.'),{statusCode:503});
 r.reportRecovery={token:randomUUID(),state:'generating',saveProgress:true,worker:{pid:process.pid,host:hostname()}};return structuredClone(r);
}
export function retrySavedReport(data,user,id,token){const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);if(r?.status==='reserved'&&r.reportRecovery?.token===token&&r.reportRecovery.state==='generating')r.reportRecovery.state='retryable';}
export function commitSavedReport(data,user,id,token){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);
 if(!r||r.reportRecovery?.token!==token)throw denied();
 if(r.status==='consumed'&&['committed','published'].includes(r.reportRecovery.state))return structuredClone(r);
 if(r.status!=='reserved'||r.reportRecovery.state!=='generating'||Date.parse(r.expiresAt)<=Date.now())throw denied();
 r.status='consumed';r.consumedAt=new Date().toISOString();r.reportRecovery.state='committed';
 if(r.planId==='prep_pack')data.accounts[user].pack.consumed++;else data.accounts[user].trialConsumed++;
 data.ledger.push({id:randomUUID(),userId:user,sessionId:id,planId:r.planId,event:'interview_consumed',createdAt:r.consumedAt});return structuredClone(r);
}
export function publishSavedReport(data,user,id,token){const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);if(r?.status==='consumed'&&r.reportRecovery?.token===token)r.reportRecovery.state='published';}
export function abandonSavedReport(data,user,id,token){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);
 if(!r||r.status!=='reserved'||r.reportRecovery?.token!==token)return false;
 r.status='released';r.reportRecovery.state='released';r.releasedAt=new Date().toISOString();
 data.ledger.push({id:randomUUID(),userId:user,sessionId:id,planId:r.planId,event:'interview_released',createdAt:r.releasedAt});return true;
}

export function disputeSavedReport(data,user,id,inputId,eligible){
 const r=data.reservations.find(r=>r.userId===user&&r.sessionId===id);if(!r?.reportRecovery)return;
 const excluded=new Set(r.reportRecovery.excludedIds??[]);if(eligible)excluded.delete(inputId);else excluded.add(inputId);r.reportRecovery.excludedIds=[...excluded];
}
