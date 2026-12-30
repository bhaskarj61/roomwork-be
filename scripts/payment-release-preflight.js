// Read-only operator evidence. Never prints credentials, account IDs or row data.
import assert from 'node:assert/strict';
import Razorpay from 'razorpay';
import {readLivePaymentConfig} from '../src/payments/live-config.js';
import {readPaymentDrain,assertAnalyticsMigrationScope} from './lib/payment-deployment.js';
const analytics=process.argv.includes('--additive-analytics');
assert.ok(process.argv.slice(2).every(a=>a==='--additive-analytics'),'Unknown release option');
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
 if(analytics)assertAnalyticsMigrationScope(files);
 const config=readLivePaymentConfig();
 const provider=config.enabled?new Razorpay({key_id:config.keyId,key_secret:config.keySecret}):null;
 if(provider?.api?.rq){provider.api.rq.defaults.timeout=10000;provider.api.rq.defaults.maxRedirects=0;}
 const payments=await readPaymentDrain(pool,{allowUnattemptedCreated:analytics,liveConfig:config,
  fetchOrder:id=>provider.orders.fetch(id),fetchAttempts:id=>provider.orders.fetchPayments(id)});
 const runtime=(await pool.query('SELECT new_orders_paused FROM live_payment_runtime WHERE staging_id=$1',[process.env.ROOMWORK_PRODUCTION_SERVICE_ID])).rows[0];
 const current=await readPaymentDrain(pool,{liveConfig:config,fetchOrder:id=>provider.orders.fetch(id),fetchAttempts:id=>provider.orders.fetchPayments(id)});
 for(const mode of ['test','live'])assert.deepEqual(
  {fingerprint:current[mode].fingerprint,outstanding:current[mode].outstanding,pendingEvents:current[mode].pendingEvents},
  {fingerprint:payments[mode].fingerprint,outstanding:payments[mode].outstanding,pendingEvents:payments[mode].pendingEvents},'Payment state changed during verification; inspect again');
 const safe=runtime?.new_orders_paused===true&&control?.new_starts===false&&active===0&&reservations.reserved===0&&reservations.pending===0&&Object.values(payments).every(p=>p.blocking===0&&p.pendingEvents===0);
 console.log(JSON.stringify({profile:analytics?'additive-analytics-012':'strict',database:identity.database,host:dsn.hostname,port:identity.port,migrations:files,newStarts:control?.new_starts,ordersPaused:runtime?.new_orders_paused??'no-row; disabled by configuration',active,...reservations,payments,safe},null,2));
 assert.equal(safe,true,'Production is not drained; do not migrate or deploy');
} finally {await pool.end();}
