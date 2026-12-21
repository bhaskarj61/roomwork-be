import { readFile } from 'node:fs/promises';
import { createDatabasePool } from '../src/infrastructure/database/pool.js';
const pool = createDatabasePool();
const client = await pool.connect();
try {
  const data = JSON.parse(await readFile(process.env.PLAN_STORE_PATH ?? './data/plan-store.json', 'utf8'));
  if (!data.accounts || !Array.isArray(data.reservations) || !Array.isArray(data.ledger)) throw new Error('Invalid credit source');
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(7286403)');
  const done = await client.query("SELECT 1 FROM data_imports WHERE name='credits-json-v1'");
  if (!done.rowCount) {
    for (const [userId, account] of Object.entries(data.accounts)) {
      // Refuse to overwrite a database allowance that has already been used.
      await client.query('INSERT INTO credit_accounts(user_id,account) VALUES ($1,$2)', [userId, JSON.stringify(account)]);
    }
    for (const r of data.reservations) await client.query('INSERT INTO credit_reservations(session_id,user_id,data) VALUES ($1,$2,$3)', [r.sessionId,r.userId,JSON.stringify(r)]);
    for (const e of data.ledger) await client.query('INSERT INTO credit_ledger(id,user_id,data) VALUES ($1,$2,$3)', [e.id,e.userId,JSON.stringify(e)]);
    await client.query("INSERT INTO data_imports(name,counts) VALUES ('credits-json-v1',$1)", [JSON.stringify({accounts:Object.keys(data.accounts).length})]);
  }
  await client.query('COMMIT');
  console.log(done.rowCount ? 'Credits were already imported; no changes made.' : 'Credit import completed. Source JSON retained.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error(`Credit import failed (${error.code ?? 'validation error'}). No changes committed.`);
  process.exitCode = 1;
} finally { client.release(); await pool.end(); }
