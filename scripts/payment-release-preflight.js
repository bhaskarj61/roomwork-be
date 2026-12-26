// Read-only operator evidence. Never prints credentials, account IDs or row data.
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {readProductionRuntime} from '../src/production/runtime.js';
const beta=readProductionRuntime();
assert.equal(beta.enabled,true,'Explicit production identity required');
const pool=createDatabasePool();
try {
 const identity=(await pool.query('SELECT current_database() AS database,inet_server_addr()::text AS address,inet_server_port() AS port')).rows[0];
 assert.equal(identity.database,beta.databaseName,'Wrong production database');
 const dsn=new URL(process.env.DATABASE_URL);
 assert.equal(dsn.hostname,'dpg-dcld39qfngtc73abgf6g-a','Unexpected production database host');
 const history=(await pool.query('SELECT name,checksum,applied_at FROM schema_migrations ORDER BY name')).rows;
 const files=[];
 for(const folder of ['migrations','production-migrations'])for(const name of (await readdir(new URL('../'+folder+'/',import.meta.url))).filter(n=>/^\d+_[a-z0-9_]+\.sql$/.test(n)).sort()) {
  const checksum=createHash('sha256').update(await readFile(new URL('../'+folder+'/'+name,import.meta.url))).digest('hex');
  const prior=history.find(r=>r.name===name);if(prior)assert.equal(prior.checksum,checksum,'Migration drift: '+name);
  files.push({name,checksum,applied:Boolean(prior)});
 }
 for(const prior of history)assert.ok(files.some(f=>f.name===prior.name),'Unknown applied migration');
 const control=(await pool.query('SELECT new_starts FROM production_beta_control WHERE singleton=true')).rows[0];
 const reservations=(await pool.query("SELECT count(*) FILTER (WHERE data->>'status'='reserved')::int AS reserved,count(*) FILTER (WHERE data->'reportCompletion'->>'state'='pending')::int AS pending FROM credit_reservations")).rows[0];
 const active=(await pool.query("SELECT count(*)::int AS active FROM production_interview_lifecycle l JOIN credit_reservations r ON r.session_id=l.session_id WHERE l.state='active' AND r.data->>'status'='reserved' AND (r.data->>'expiresAt')::timestamptz>now()")).rows[0].active;
 const payments={};
 for(const mode of ['test','live']) {
  payments[mode]=(await pool.query(`SELECT count(*) FILTER (WHERE data->>'status' IN ('creating','creation_uncertain','created','pending','refund_pending'))::int AS outstanding FROM ${mode}_payment_purchases`)).rows[0];
  payments[mode].pendingEvents=(await pool.query(`SELECT count(*)::int AS pending FROM ${mode}_payment_events WHERE NOT processed`)).rows[0].pending;
 }
 const runtime=(await pool.query('SELECT new_orders_paused FROM live_payment_runtime WHERE staging_id=$1',[process.env.ROOMWORK_PRODUCTION_SERVICE_ID])).rows[0];
 const safe=control?.new_starts===false&&active===0&&reservations.reserved===0&&reservations.pending===0&&Object.values(payments).every(p=>p.outstanding===0&&p.pendingEvents===0);
 console.log(JSON.stringify({database:identity.database,host:dsn.hostname,port:identity.port,migrations:files,newStarts:control?.new_starts,ordersPaused:runtime?.new_orders_paused??'no-row; disabled by configuration',active,...reservations,payments,safe},null,2));
 assert.equal(safe,true,'Production is not drained; do not migrate or deploy');
} finally {await pool.end();}
