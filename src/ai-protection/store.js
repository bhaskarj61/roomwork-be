import {createHash,randomUUID} from 'node:crypto';
import {readAiProtection,istDay,protectionError,capacityMessages} from './config.js';
const lockSql='SELECT pg_advisory_xact_lock(20261227, 10)';
// Match the existing browser's 25-second graceful-close fallback. Reconnects
// still stop at the interview deadline; closing transport retains its room.
export const CLOSING_GRACE_MS=25000;
/** All admissions and sales decisions serialize on the same database lock.
 * No provider network request is made while holding this global lock. */
export class AiProtection {
 constructor(pool,{limits=readAiProtection(),now=()=>Date.now(),fetchImpl=fetch,apiKey,worker=randomUUID()}={}){Object.assign(this,{pool,limits,now,fetchImpl,apiKey,worker});this.healthy=false;this.sampleWaiters=new Map();this.deadlineTimers=new Map();}
 async transaction(fn){const c=await this.pool.connect();try{await c.query('BEGIN');await c.query(lockSql);const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}}
 async open(c){if(!(await c.query('SELECT new_billable FROM ai_runtime_control WHERE singleton=true FOR SHARE')).rows[0]?.new_billable)throw protectionError('AI_PAUSED');}
 async admit(c,owner,session,kind){
  await c.query(lockSql);await this.open(c);
  if(!this.healthy)throw protectionError('AI_WATCHDOG_UNAVAILABLE');
  const now=this.now(),day=istDay(now),timestamp=new Date(now);
  const existing=(await c.query('SELECT * FROM ai_admissions WHERE session_id=$1',[session])).rows[0];
  if(existing){if(existing.owner_id!==owner||existing.closed_at)throw protectionError('ADMISSION_CLOSED');return existing;}
  const rows=(await c.query("SELECT *,to_char(day,'YYYY-MM-DD') AS day_key FROM ai_admissions")).rows;
  const openCalls=new Set((await c.query("SELECT session_id FROM ai_calls WHERE state<>'closed'")).rows.map(r=>r.session_id));
  const active=rows.filter(r=>!r.closed_at&&(Number(r.deadline??r.setup_expires_at)>now||openCalls.has(r.session_id)));
  if(active.some(r=>r.owner_id===owner)||active.length>=this.limits.concurrent||kind==='free'&&active.filter(r=>r.kind==='free').length>=this.limits.concurrent-this.limits.paidReserved)throw protectionError('AI_BUSY',kind==='paid'?capacityMessages.paid:capacityMessages.busy,429);
  if(kind==='free'&&rows.some(r=>r.owner_id===owner&&r.kind==='free'))throw protectionError('FREE_LIFETIME_USED','Your free interview has already been used.',403);
  if(rows.filter(r=>r.day_key===day&&r.kind===kind).length>=(kind==='free'?this.limits.freeDaily:this.limits.paidDaily))throw protectionError('AI_DAILY_CAPACITY',kind==='paid'?capacityMessages.paid:capacityMessages.free,429);
  return (await c.query('INSERT INTO ai_admissions(session_id,owner_id,day,kind,created_at,setup_expires_at) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[session,owner,day,kind,timestamp,new Date(now+180000)])).rows[0];
 }
 async rate(owner,ip,kind,{account=30,network=300,seconds=60}={}){
  // request.ip is Fastify's socket peer unless an explicit trusted proxy is set.
  // Never trust client-supplied X-Forwarded-For directly. Only hashed IP retained.
  const now=this.now(),start=new Date(Math.floor(now/(seconds*1000))*seconds*1000);
  await this.transaction(async c=>{for(const [scope,id,max]of [['account',owner,account],['network',ip,network]]){if(!id)continue;const key=createHash('sha256').update(`${kind}:${scope}:${id}`).digest('hex');const r=(await c.query(`INSERT INTO ai_rate_windows(key,window_start,count) VALUES($1,$2,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN ai_rate_windows.window_start=EXCLUDED.window_start THEN ai_rate_windows.count+1 ELSE 1 END,window_start=EXCLUDED.window_start RETURNING count`,[key,start])).rows[0];if(r.count>max)throw protectionError('RATE_LIMIT','Please wait a moment before trying again.',429);}await c.query('DELETE FROM ai_rate_windows WHERE window_start<$1',[new Date(now-86400000)]);});
 }
 async saleCapacity(c=this.pool){
  const open=(await c.query('SELECT new_billable FROM ai_runtime_control WHERE singleton=true')).rows[0]?.new_billable&&(await c.query('SELECT new_starts FROM production_beta_control WHERE singleton=true')).rows[0]?.new_starts;
  if(!open||!this.healthy)return false;
  const used=(await c.query("SELECT count(*)::int AS n FROM ai_admissions WHERE day=$1 AND kind='paid'",[istDay(this.now())])).rows[0].n;
  const credits=(await c.query(`SELECT coalesce(sum(greatest(0,coalesce((account->'pack'->>'granted')::int,0)-coalesce((account->'pack'->>'consumed')::int,0)-(SELECT count(*) FROM credit_reservations r WHERE r.user_id=a.user_id AND r.data->>'planId'='prep_pack' AND r.data->>'status'='reserved' AND (r.data->>'expiresAt')::timestamptz>now()))),0)::int AS n FROM credit_accounts a`)).rows[0].n;
  const orders=(await c.query("SELECT count(*)::int AS n FROM live_payment_purchases WHERE data->>'status' IN ('creating','creation_uncertain','created','pending','refund_pending')")).rows[0].n;
  return used+credits+orders<this.limits.paidDaily;
 }
 async reserveSale(operation){return this.transaction(async c=>{if(!await this.saleCapacity(c))throw protectionError('DELIVERY_UNAVAILABLE','Purchases are temporarily unavailable. Please try again shortly.');return operation(c);});}
 async operation(owner,session,kind,{continuation=false,max=2}={}){
  return this.transaction(async c=>{
   if(!continuation)await this.open(c);
   const a=(await c.query('SELECT * FROM ai_admissions WHERE owner_id=$1 AND session_id=$2 FOR UPDATE',[owner,session])).rows[0];
   if(!a)throw protectionError('INTERVIEW_NOT_FOUND','Interview not found.',404);
   if(kind==='report'){
    if(!a.connection_attempts&&!a.legacy_admission)throw protectionError('NO_INTERVIEW_EVIDENCE','Interview not found.',404);
    if(a.report_attempts>=max)throw protectionError('REPORT_ATTEMPTS_EXHAUSTED');
    await c.query('UPDATE ai_admissions SET report_attempts=report_attempts+1 WHERE session_id=$1',[session]);
   }
   const id=randomUUID();await c.query("INSERT INTO ai_operations(id,owner_id,session_id,kind,state) VALUES($1,$2,$3,$4,'pending')",[id,owner,session,kind]);return id;
  });
 }
 async finishOperation(id,state,usage=null){await this.pool.query('UPDATE ai_operations SET state=$2,provider_usage=$3 WHERE id=$1',[id,state,usage?JSON.stringify(usage):null]);}
 async sample(owner,signature,generate){
  const key=createHash('sha256').update(signature).digest('hex');
  const lookup=()=>this.pool.query('SELECT * FROM ai_voice_cache WHERE cache_key=$1',[key]);
  const cached=(await lookup()).rows[0];if(cached?.state==='ready')return cached.audio;
  if(this.sampleWaiters.has(key))return this.sampleWaiters.get(key);
  const attempt=await this.transaction(async c=>{
   const row=(await c.query('SELECT * FROM ai_voice_cache WHERE cache_key=$1 FOR UPDATE',[key])).rows[0];
   if(row?.state==='ready')return {audio:row.audio};
   // A crashed or timed-out provider request is not automatically retried.
   if(row?.state==='pending'||row?.state==='failed'&&this.now()-Number(row.updated_at)<60000)throw protectionError('VOICE_PENDING','The speaker check is temporarily unavailable. Please try again shortly.');
   await this.open(c);
   const count=(await c.query("SELECT count(*)::int AS n FROM ai_operations WHERE kind='sample' AND (created_at AT TIME ZONE 'Asia/Kolkata')::date=$1",[istDay(this.now())])).rows[0].n;
   if(count>=this.limits.samplesDaily)throw protectionError('VOICE_CAPACITY');
   const id=randomUUID();await c.query("INSERT INTO ai_operations(id,owner_id,kind,state) VALUES($1,$2,'sample','pending')",[id,owner]);
   await c.query("INSERT INTO ai_voice_cache(cache_key,state,attempt_id,updated_at) VALUES($1,'pending',$2,$3) ON CONFLICT(cache_key) DO UPDATE SET state='pending',attempt_id=EXCLUDED.attempt_id,updated_at=EXCLUDED.updated_at,audio=NULL",[key,id,new Date(this.now())]);return {id};
  });
  if(attempt.audio)return attempt.audio;
  const work=(async()=>{try{const audio=await generate();if(!Buffer.isBuffer(audio)||audio.length>2*1024*1024)throw Error('Invalid sample');await this.pool.query("UPDATE ai_voice_cache SET state='ready',audio=$2,updated_at=$3 WHERE cache_key=$1 AND attempt_id=$4",[key,audio,new Date(this.now()),attempt.id]);await this.finishOperation(attempt.id,'completed');return audio;}catch(e){await this.pool.query("UPDATE ai_voice_cache SET state='failed',updated_at=$2 WHERE cache_key=$1 AND attempt_id=$3",[key,new Date(this.now()),attempt.id]).catch(()=>{});await this.finishOperation(attempt.id,'failed').catch(()=>{});throw e;}finally{this.sampleWaiters.delete(key);}})();this.sampleWaiters.set(key,work);return work;
 }
 async createCall(owner,session,sdp,settings,{reconnect=false}={}){
  if(typeof sdp!=='string'||sdp.length>48000||!sdp.startsWith('v=0'))throw protectionError('INVALID_SDP','The voice connection could not be started.',400);
  if(!this.healthy)throw protectionError('AI_WATCHDOG_UNAVAILABLE');
  if(reconnect){const a=(await this.pool.query('SELECT deadline,setup_expires_at,closed_at FROM ai_admissions WHERE owner_id=$1 AND session_id=$2',[owner,session])).rows[0];if(!a||a.closed_at||Number(a.deadline??a.setup_expires_at)<=this.now())throw protectionError('INTERVIEW_EXPIRED','Your interview time is complete.',410);}
  const prior=(await this.pool.query("SELECT c.* FROM ai_calls c JOIN ai_admissions a ON a.session_id=c.session_id WHERE c.session_id=$1 AND a.owner_id=$2 AND c.state<>'closed'",[session,owner])).rows[0];
  if(prior){if(!reconnect||prior.state!=='active')throw protectionError('CALL_ALREADY_ACTIVE',capacityMessages.busy,409);await this.endCall(prior);}
  const call=await this.transaction(async c=>{
   const a=(await c.query('SELECT * FROM ai_admissions WHERE owner_id=$1 AND session_id=$2 FOR UPDATE',[owner,session])).rows[0];const now=this.now();
   if(!a||a.closed_at||Number(a.deadline??a.setup_expires_at)<=now)throw protectionError('INTERVIEW_EXPIRED','Your interview time is complete.',410);
   if(!a.deadline)await this.open(c); // shutdown permits bounded reconnect of an existing call only.
   if(a.connection_attempts>=this.limits.connections)throw protectionError('CONNECTION_ATTEMPTS_EXHAUSTED');
   if((await c.query("SELECT id FROM ai_calls WHERE session_id=$1 AND state<>'closed'",[session])).rowCount)throw protectionError('CALL_ALREADY_ACTIVE',capacityMessages.busy,409);
   const r=(await c.query('SELECT data FROM credit_reservations WHERE session_id=$1 AND user_id=$2',[session,owner])).rows[0]?.data;
   if(r?.status!=='reserved'||Date.parse(r.expiresAt)<=now)throw protectionError('NO_ALLOWANCE',capacityMessages.unavailable,403);
   const deadline=a.deadline??new Date(now+(a.kind==='free'?240:900)*1000),id=randomUUID();
   await c.query('UPDATE ai_admissions SET deadline=$2,connection_attempts=connection_attempts+1 WHERE session_id=$1',[session,deadline]);
   await c.query("INSERT INTO ai_operations(id,session_id,owner_id,kind,state) VALUES($1,$2,$3,'call','pending')",[id,session,owner]);
   await c.query("INSERT INTO ai_calls(id,session_id,deadline,state) VALUES($1,$2,$3,'creating')",[id,session,deadline]);return {id,session_id:session,deadline};
  });
  let providerId;
  try{
   const form=new FormData();form.set('sdp',sdp);form.set('session',JSON.stringify(settings));
   const response=await this.fetchImpl('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:`Bearer ${this.apiKey}`},body:form,signal:AbortSignal.timeout(20000)});
   if(!response.ok){await this.pool.query("UPDATE ai_calls SET state='closed',closed_at=$2 WHERE id=$1",[call.id,new Date(this.now())]);await this.finishOperation(call.id,'failed');throw protectionError('CALL_REJECTED');}
   const location=response.headers.get('location')??'';providerId=location.match(/^\/?(?:https:\/\/api\.openai\.com\/)?v1\/realtime\/calls\/(rtc_[A-Za-z0-9_-]+|[A-Za-z0-9_-]+)$/)?.[1];
   if(!providerId)throw Error('Call identity unavailable');
   this.armDeadline({...call,provider_id:providerId});
   await this.pool.query("UPDATE ai_calls SET provider_id=$2,state='active' WHERE id=$1",[call.id,providerId]);
   const answer=await response.text();if(!answer.startsWith('v=0'))throw Error('Invalid SDP answer');
   await this.finishOperation(call.id,'completed');return {sdp:answer,deadline:call.deadline};
  }catch(e){
   if(providerId){await this.fetchImpl(`https://api.openai.com/v1/realtime/calls/${providerId}/hangup`,{method:'POST',headers:{Authorization:`Bearer ${this.apiKey}`},signal:AbortSignal.timeout(10000)}).catch(()=>{});}
   await this.pool.query("UPDATE ai_calls SET state='uncertain' WHERE id=$1 AND state<>'closed'",[call.id]).catch(()=>{});
   await this.finishOperation(call.id,'uncertain').catch(()=>{});throw protectionError(e.code??'CALL_UNCERTAIN');
  }
 }
 armDeadline(call){
  if(this.deadlineTimers.has(call.id))return;
  const terminate=async()=>{
   try{await this.endCall(call);this.deadlineTimers.delete(call.id);}
   catch{this.healthy=false;const retry=setTimeout(terminate,2000);retry.unref?.();this.deadlineTimers.set(call.id,retry);}
  };
  const timer=setTimeout(terminate,Math.max(0,Number(call.deadline)+CLOSING_GRACE_MS-this.now()));timer.unref?.();this.deadlineTimers.set(call.id,timer);
 }
 stopTimers(){for(const timer of this.deadlineTimers.values())clearTimeout(timer);this.deadlineTimers.clear();}
 async endCall(call){
  if(call.state==='closed')return;
  if(!call.provider_id)throw protectionError('UNRESOLVED_CALL');
  const r=await this.fetchImpl(`https://api.openai.com/v1/realtime/calls/${call.provider_id}/hangup`,{method:'POST',headers:{Authorization:`Bearer ${this.apiKey}`},signal:AbortSignal.timeout(10000)});
  if(!r.ok&&r.status!==404&&r.status!==410)throw protectionError('CALL_TERMINATION_FAILED');
  clearTimeout(this.deadlineTimers.get(call.id));this.deadlineTimers.delete(call.id);
  await this.pool.query("UPDATE ai_calls SET state='closed',closed_at=$2 WHERE id=$1",[call.id,new Date(this.now())]);
 }
 async closeSession(owner,session){for(const call of (await this.pool.query("SELECT c.* FROM ai_calls c JOIN ai_admissions a ON a.session_id=c.session_id WHERE a.owner_id=$1 AND a.session_id=$2 AND c.state<>'closed'",[owner,session])).rows)await this.endCall(call);await this.pool.query('UPDATE ai_admissions SET closed_at=coalesce(closed_at,$3) WHERE owner_id=$1 AND session_id=$2',[owner,session,new Date(this.now())]);}
 async sweep({restart=false}={}){
  this.healthy=false;
  const calls=(await this.pool.query("SELECT * FROM ai_calls WHERE state<>'closed'")).rows;
  for(const call of calls){if(call.state==='uncertain'&&call.provider_id){await this.endCall(call);continue;}if(call.state==='uncertain'||call.state==='creating'&&(restart||this.now()-Number(call.created_at)>25000)){throw protectionError('UNRESOLVED_CALL');}if(call.state==='creating')continue;if(restart||Number(call.deadline)+CLOSING_GRACE_MS<=this.now())await this.endCall(call);}
  await this.pool.query('UPDATE ai_admissions SET closed_at=$1 WHERE closed_at IS NULL AND coalesce(deadline,setup_expires_at)<=$1 AND NOT EXISTS(SELECT 1 FROM ai_calls c WHERE c.session_id=ai_admissions.session_id AND c.state<>\'closed\')',[new Date(this.now())]);
  this.healthy=true;
 }
 async status(){const day=istDay(this.now());const admissions=(await this.pool.query('SELECT kind,count(*)::int AS count FROM ai_admissions WHERE day=$1 GROUP BY kind',[day])).rows;const operations=(await this.pool.query("SELECT kind,state,count(*)::int AS count FROM ai_operations WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date=$1 GROUP BY kind,state",[day])).rows;const providerUsage=(await this.pool.query("SELECT kind,state,provider_usage AS usage FROM ai_operations WHERE provider_usage IS NOT NULL AND (created_at AT TIME ZONE 'Asia/Kolkata')::date=$1",[day])).rows;const active=(await this.pool.query("SELECT count(*)::int AS n FROM ai_admissions WHERE closed_at IS NULL AND (coalesce(deadline,setup_expires_at)>$1 OR EXISTS(SELECT 1 FROM ai_calls c WHERE c.session_id=ai_admissions.session_id AND c.state<>'closed'))",[new Date(this.now())])).rows[0].n;const used=kind=>admissions.find(r=>r.kind===kind)?.count??0;return {day,timeZone:'Asia/Kolkata',limits:this.limits,freeStarted:used('free'),paidStarted:used('paid'),active,freeRemaining:Math.max(0,this.limits.freeDaily-used('free')),paidRemaining:Math.max(0,this.limits.paidDaily-used('paid')),operations,reportedProviderUsage:providerUsage,watchdogHealthy:this.healthy,newBillable:(await this.pool.query('SELECT new_billable FROM ai_runtime_control WHERE singleton=true')).rows[0]?.new_billable,actualProviderUsage:'Unavailable: native WebRTC usage events are client-originated and are not trusted accounting.',maximumAdmittedMinutes:this.limits.freeDaily*4+this.limits.paidDaily*15,maximumClosingMinutes:(this.limits.freeDaily+this.limits.paidDaily)*CLOSING_GRACE_MS/60000};}
}
