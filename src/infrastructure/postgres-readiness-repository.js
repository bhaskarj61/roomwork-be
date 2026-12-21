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
   for (const f of data.feedback) if (!existing.has(f.id)) await client.query('INSERT INTO user_feedback(id,user_id,event_id,data,created_at) VALUES ($1,$2,$3,$4,$5)',[f.id,user,f.eventId,JSON.stringify(f),f.createdAt]);
   if(!this.client)await client.query('COMMIT'); return result;
  } catch(error) { if(!this.client)await client.query('ROLLBACK'); throw error; }
  finally { if(!this.client)client.release(); }
 }
 async admin() {
  const result=await this.pool.query('SELECT data FROM user_feedback ORDER BY created_at DESC,id DESC');
  return result.rows.map(({data:{userId,eventId,...feedback}})=>feedback);
 }
 async status(id,status) {
  const result=await this.pool.query(`UPDATE user_feedback SET data=jsonb_set(data,'{status}',to_jsonb($2::text)) WHERE id=$1 RETURNING id`,[id,status]);
  if (!result.rowCount) throw Object.assign(new Error('Feedback not found.'),{statusCode:404});
  return {id,status};
 }
}
