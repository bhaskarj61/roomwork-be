// Offline upgrade check; harness supplies only its uniquely named disposable DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {WebhookInbox} from '../src/payments/webhook-inbox.js';
test('upgrade preserves prior migration checksums and legacy receipts; both inbox schemas are additive',async t=>{
 const name=process.env.ROOMWORK_DISPOSABLE_DB;assert.match(name??'',/^roomwork_production_[a-f0-9]{32}$/);
 const url=new URL(process.env.DATABASE_URL);assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/'+name);
 const pool=new pg.Pool({connectionString:url.href});t.after(()=>pool.end());
 assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,name);
 const temp=await mkdtemp(join(tmpdir(),'ik-upgrade-'));t.after(()=>rm(temp,{recursive:true,force:true}));
 for(const folder of ['migrations','production-migrations']){
  const dest=join(temp,folder);await mkdir(dest);
  for(const file of await readdir(new URL('../'+folder+'/',import.meta.url))){
   if(!file.endsWith('.sql')||file.includes('webhook_inbox')||file==='010_ai_protection.sql'||file==='011_growth.sql'||file==='012_google_ads.sql'||file==='013_reliability.sql')continue;
   await writeFile(join(dest,file),await readFile(new URL('../'+folder+'/'+file,import.meta.url)));
  }
  await migrateDatabase(pool,pathToFileURL(dest+'/'));
 }
 const before=(await pool.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;assert.equal(before.length,7);
 await pool.query("INSERT INTO users(id,email) VALUES('legacy-owner','legacy@example.test')");
 await pool.query("INSERT INTO credit_accounts(user_id,account) VALUES('legacy-owner',$1)",[JSON.stringify({trialGranted:1,trialConsumed:0})]);
 await pool.query("INSERT INTO credit_reservations(session_id,user_id,data) VALUES('legacy-session','legacy-owner',$1)",[JSON.stringify({status:'reserved',planId:'free_trial',expiresAt:new Date(Date.now()+600000).toISOString()})]);
 await pool.query("INSERT INTO production_interview_lifecycle(session_id,owner_id,role,level,save_progress,max_duration_seconds,expires_at,worker_id) VALUES('legacy-session','legacy-owner','frontend-engineer','Senior',true,240,now()+interval '10 minutes','previous-worker')");
 for(const mode of ['test','live'])await pool.query(`INSERT INTO ${mode}_payment_events(event_id,kind,payment_id,body_digest) VALUES('legacy','payment.captured','pay_legacy',$1)`,['a'.repeat(64)]);
 assert.deepEqual(await migrateDatabase(pool),['008_test_webhook_inbox.sql','011_growth.sql','012_google_ads.sql','013_reliability.sql']);
 assert.deepEqual(await migrateDatabase(pool,new URL('../production-migrations/',import.meta.url)),['009_live_webhook_inbox.sql','010_ai_protection.sql']);
 assert.deepEqual((await pool.query("SELECT name,checksum FROM schema_migrations WHERE name NOT LIKE $1 AND name<>'010_ai_protection.sql' AND name<>'011_growth.sql' AND name<>'012_google_ads.sql' AND name<>'013_reliability.sql' ORDER BY name",['%webhook_inbox%'])).rows,before);
 const migrated=(await pool.query("SELECT legacy_admission,connection_attempts FROM ai_admissions WHERE session_id='legacy-session'")).rows[0];
 assert.deepEqual(migrated,{legacy_admission:true,connection_attempts:0},'historical ownership retained without invented provider attempts');
 assert.deepEqual((await pool.query("SELECT account FROM credit_accounts WHERE user_id='legacy-owner'")).rows[0].account,{trialGranted:1,trialConsumed:0},'migration never changes customer balance');
 for(const folder of ['migrations','production-migrations'])for(const file of await readdir(new URL('../'+folder+'/',import.meta.url))){
  if(!file.endsWith('.sql'))continue;
  const expected=createHash('sha256').update(await readFile(new URL('../'+folder+'/'+file,import.meta.url))).digest('hex');
  assert.equal((await pool.query('SELECT checksum FROM schema_migrations WHERE name=$1',[file])).rows[0].checksum,expected);
 }
 for(const mode of ['test','live']){
  const inbox=new WebhookInbox(pool,mode,'upgrade-fixture');await inbox.ready();
  const row=(await pool.query(`SELECT * FROM ${mode}_payment_events WHERE event_id='legacy'`)).rows[0];
  assert.equal(row.receiver_scope,null);assert.equal(row.next_attempt_at,null);assert.equal(row.processed,false);
  assert.equal(await inbox.claim(),undefined,'Legacy pending events are not silently adopted');
  await inbox.accept({event_id:'new',kind:'payment.failed',payment_id:'pay_new',refund_id:null,body_digest:'b'.repeat(64)});
  const job=await inbox.claim();assert.equal(job.event_id,'new');await inbox.finish(job);
 }
 assert.deepEqual(await migrateDatabase(pool),[]);assert.deepEqual(await migrateDatabase(pool,new URL('../production-migrations/',import.meta.url)),[]);
});
