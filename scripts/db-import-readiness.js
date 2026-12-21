import { readFile } from 'node:fs/promises';
import { createDatabasePool } from '../src/infrastructure/database/pool.js';
const pool=createDatabasePool();const client=await pool.connect();
try {
 const data=JSON.parse(await readFile(process.env.READINESS_STORE_PATH ?? './data/readiness-store.json','utf8'));
 if (!data.accounts || !Array.isArray(data.feedback)) throw new Error('Invalid source');
 await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(7286404)');
 const done=await client.query("SELECT 1 FROM data_imports WHERE name='readiness-json-v1'");
 if (!done.rowCount) {
  for (const [user,account] of Object.entries(data.accounts)) await client.query('INSERT INTO preparation_accounts(user_id,data) VALUES ($1,$2)',[user,JSON.stringify(account)]);
  for (const f of data.feedback) await client.query('INSERT INTO user_feedback(id,user_id,event_id,data,created_at) VALUES ($1,$2,$3,$4,$5)',[f.id,f.userId,f.eventId,JSON.stringify(f),f.createdAt]);
  await client.query("INSERT INTO data_imports(name,counts) VALUES ('readiness-json-v1',$1)",[JSON.stringify({accounts:Object.keys(data.accounts).length,feedback:data.feedback.length})]);
 }
 await client.query('COMMIT');console.log(done.rowCount?'Preparation data was already imported; no changes made.':'Preparation import complete. Source JSON retained.');
} catch(error) {
 await client.query('ROLLBACK');console.error(`Preparation import failed (${error.code ?? 'validation error'}). No changes committed.`);process.exitCode=1;
} finally { client.release();await pool.end(); }
