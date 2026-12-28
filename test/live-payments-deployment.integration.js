// Isolated PostgreSQL only. All provider responses/signatures are synthetic.
import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,readdir,readFile,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {PostgresLivePaymentRepository} from '../src/payments/live-repository.js';import {LivePaymentService} from '../src/payments/live-service.js';import {WebhookInbox,processNext} from '../src/payments/webhook-inbox.js';
import {fixtureConfig,userA,ProviderDouble,sign} from './payment-fixtures.js';import {readPaymentDrain} from '../scripts/lib/payment-deployment.js';
test('additive 012 preserves unpaid orders; later signed capture and redelivery settle once across restart while orders paused',async t=>{
 assert.match(process.env.ROOMWORK_DISPOSABLE_DB||'',/^roomwork_production_[a-f0-9]{32}$/);const pool=createDatabasePool();t.after(()=>pool.end());
 const dir=await mkdtemp(join(tmpdir(),'ik-analytics-prior-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const name of await readdir(new URL('../migrations/',import.meta.url)))if(name.endsWith('.sql')&&name!=='012_google_ads.sql')await writeFile(join(dir,name),await readFile(new URL('../migrations/'+name,import.meta.url)));
 await migrateDatabase(pool,pathToFileURL(dir+'/'));await migrateDatabase(pool,new URL('../production-migrations/',import.meta.url));
 await pool.query('INSERT INTO users(id,email,google_sub) VALUES($1,$2,$1)',[userA.id,userA.email]);
 const cfg={...fixtureConfig(),mode:'live',keyId:'rzp_live_SYNTHETIC',merchantId:'acc_Synthetic'};
 const repo=new PostgresLivePaymentRepository(pool,cfg.stagingId),provider=new ProviderDouble(),service=new LivePaymentService(cfg,repo,provider);
 const purchase=await service.create(userA,{saveProgress:true,planId:'starter',idempotencyKey:'analytics_prior_order_0001'});
 await pool.query("UPDATE live_payment_purchases SET created_at=now()-interval '1 hour' WHERE id=$1",[purchase.id]);await repo.pauseOrders(true);
 const before=(await pool.query('SELECT * FROM live_payment_purchases')).rows;
 const evidence=await readPaymentDrain(pool,{allowUnattemptedCreated:true,liveConfig:cfg,
  fetchOrder:async()=>({...provider.orders[0],status:'created',attempts:0,amount_paid:0,amount_due:9900}),fetchAttempts:async()=>({entity:'collection',count:0,items:[]})});
 assert.equal(evidence.live.blocking,0);assert.deepEqual(await migrateDatabase(pool),['012_google_ads.sql']);assert.deepEqual((await pool.query('SELECT * FROM live_payment_purchases')).rows,before);
 assert.equal((await pool.query('SELECT count(*)::int n FROM credit_ledger')).rows[0].n,0);
 const pay=provider.capture(purchase),raw=Buffer.from(JSON.stringify({event:'payment.captured',account_id:cfg.merchantId,payload:{payment:{entity:{id:pay.id}}}}));
 const inbox=new WebhookInbox(pool,'live',JSON.stringify([cfg.stagingId,cfg.merchantId]));await inbox.ready();
 const restarted=new LivePaymentService(cfg,new PostgresLivePaymentRepository(pool,cfg.stagingId),provider);
 assert.equal((await restarted.webhook(raw,sign(raw,cfg.webhookSecret),'analytics_late_capture',inbox)).queued,true);
 assert.equal(await processNext(inbox,restarted,{warn(){},error(){}}),true);
 assert.equal((await restarted.webhook(raw,sign(raw,cfg.webhookSecret),'analytics_late_capture',inbox)).duplicate,true);
 assert.equal((await restarted.status(userA,purchase.id)).granted,true);
 assert.equal((await pool.query("SELECT count(*)::int n FROM credit_ledger WHERE data->>'event'='live_payment_granted'")).rows[0].n,1);
 assert.equal((await pool.query('SELECT processed FROM live_payment_events')).rows[0].processed,true);assert.equal(await repo.ordersPaused(),true);
 await assert.rejects(restarted.create(userA,{saveProgress:true,planId:'starter',idempotencyKey:'new_order_while_paused_0001'}),{statusCode:503});
 assert.deepEqual(await migrateDatabase(pool),[]);
});
