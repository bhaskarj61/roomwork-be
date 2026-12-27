import {feedbackFilters,feedbackSummary,feedbackPublic,unavailableBusinessMetrics} from '../domain/product-feedback.js';
import { ReadinessRepository } from '../application/readiness-repository.js';

/** Shared domain operations run under an account lock; no other account is loaded. */
export class PostgresReadinessRepository extends ReadinessRepository {
 constructor(pool, client = null) { super(); this.pool=pool; this.client=client; }
 async update(operation,user) {
  if (!user) throw new Error('An account scope is required.');
  const client=this.client??await this.pool.connect();
  try {
   if(!this.client)await client.query('BEGIN');
   // Lock the durable user row, including for a user's first write and deletion.
   const owner=await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
   if (!owner.rowCount) throw Object.assign(new Error('Account not found.'),{statusCode:404});
   const account=await client.query('SELECT data FROM preparation_accounts WHERE user_id=$1',[user]);
   const feedback=await client.query('SELECT data FROM user_feedback WHERE user_id=$1 ORDER BY created_at,id',[user]);
   const data={accounts:account.rowCount?{[user]:account.rows[0].data}:{},feedback:feedback.rows.map(r=>r.data)};
   const existing=new Set(data.feedback.map(f=>f.id));
   const result=await operation(data);
   if (data.accounts[user]) await client.query(`INSERT INTO preparation_accounts(user_id,data) VALUES ($1,$2)
    ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data`,[user,JSON.stringify(data.accounts[user])]);
   else await client.query('DELETE FROM preparation_accounts WHERE user_id=$1',[user]);
   const retained=data.feedback.map(f=>f.id);
   await client.query('DELETE FROM user_feedback WHERE user_id=$1 AND NOT (id=ANY($2::text[]))',[user,retained]);
   for (const f of data.feedback) await client.query('INSERT INTO user_feedback(id,user_id,event_id,data,created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data WHERE user_feedback.user_id=EXCLUDED.user_id',[f.id,user,f.eventId,JSON.stringify(f),f.createdAt]);
   if(!this.client)await client.query('COMMIT'); return result;
  } catch(error) { if(!this.client)await client.query('ROLLBACK'); throw error; }
  finally { if(!this.client)client.release(); }
 }
 async accountCounts() {
  const {rows}=await this.pool.query(`SELECT
   COUNT(DISTINCT u.google_sub)::int AS "googleAccounts",
   COUNT(DISTINCT u.google_sub) FILTER (WHERE u.created_at >=
    (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'))::int AS "newAccountsToday",
   COUNT(DISTINCT u.google_sub) FILTER (WHERE EXISTS
    (SELECT 1 FROM auth_sessions s WHERE s.user_id=u.id AND s.expires_at>now()))::int AS "accountsWithValidSessions",
   now() AS "updatedAt"
   FROM users u WHERE u.google_sub IS NOT NULL`);
  return rows[0];
 }
 async admin() {
  const result=await this.pool.query('SELECT data FROM user_feedback ORDER BY created_at DESC,id DESC');
  return result.rows.map(({data:{userId,eventId,...feedback}})=>feedback);
 }
 async feedbackInbox(query){
  const filters=feedbackFilters(query),f=filters;
  const where=`created_at >= $1 AND created_at <= $2 AND ($3::boolean OR COALESCE((data->>'internal')::boolean,false)=false) AND ($4='all' OR COALESCE(data->>'kind','legacy')=$4) AND ($5='all' OR COALESCE(data->>'interviewType','unknown')=$5) AND ($6='all' OR data->>'status'=$6)`;
  const args=[f.from,f.to,f.internal,f.kind,f.plan,f.status],client=await this.pool.connect();
  try{
   await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   // Aggregate only bounded metadata, never comments/identities, over the entire filtered cohort.
   const aggregate=await client.query(`SELECT count(*)::int total, count(*) FILTER(WHERE data->>'kind'='experience' AND data->>'ratingScale'='four-point-v1')::int rated, avg((CASE WHEN data->>'kind'='experience' AND data->>'ratingScale'='four-point-v1' THEN (data->>'rating')::int END)) average FROM user_feedback WHERE ${where}`,args);
   const bins=await client.query(`SELECT data->>'kind' kind,data->>'ratingScale' scale,data->>'rating' rating,data->'issues' issues,data->>'reason' reason,data->>'realism' realism,data->>'willingness' willingness,count(*)::int n FROM user_feedback WHERE ${where} GROUP BY 1,2,3,4,5,6,7`,args);
   const summary={total:aggregate.rows[0].total,ratingCount:aggregate.rows[0].rated,average:aggregate.rows[0].average===null?null:Number(aggregate.rows[0].average),distribution:[0,0,0,0],issues:{},reasons:{},purchaseCount:0};
   summary.realism={answered:0,eligible:0,counts:{Yes:0,Somewhat:0,No:0}};summary.willingness={answered:0,eligible:0,counts:{Yes:0,Unsure:0,No:0}};
   for(const b of bins.rows){if(b.kind==='experience')for(const key of ['realism','willingness']){summary[key].eligible+=b.n;if(Object.hasOwn(summary[key].counts,b[key])){summary[key].counts[b[key]]+=b.n;summary[key].answered+=b.n;}}}
   for(const b of bins.rows){if(b.kind==='experience'&&b.scale==='four-point-v1'){summary.distribution[Number(b.rating)-1]+=b.n;for(const i of b.issues??[])if(i!=='Worked well')summary.issues[i]=(summary.issues[i]??0)+b.n;}if(b.kind==='purchase'){summary.purchaseCount+=b.n;if(b.reason)summary.reasons[b.reason]=(summary.reasons[b.reason]??0)+b.n;}}
   const rows=await client.query(`SELECT data FROM user_feedback WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT $7 OFFSET $8`,[...args,f.limit,(f.page-1)*f.limit]);
   await client.query('COMMIT');return {filters,summary,rows:rows.rows.map(r=>feedbackPublic(r.data)),business:unavailableBusinessMetrics()};
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 }
 async status(id,status){
  const owner=(await this.pool.query('SELECT user_id FROM user_feedback WHERE id=$1',[id])).rows[0]?.user_id;
  if(!owner)throw Object.assign(new Error('Feedback not found.'),{statusCode:404});
  return this.update(data=>{const row=data.feedback.find(f=>f.id===id);if(!row)throw Object.assign(new Error('Feedback not found.'),{statusCode:404});row.status=status;return {id,status};},owner);
 }
}
