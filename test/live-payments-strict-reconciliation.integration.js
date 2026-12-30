// Actual PostgreSQL + existing payment service/inbox. Provider is synthetic; no external calls.
import test from 'node:test';import assert from 'node:assert/strict';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {PostgresLivePaymentRepository} from '../src/payments/live-repository.js';
import {LivePaymentService} from '../src/payments/live-service.js';
import {WebhookInbox,processNext} from '../src/payments/webhook-inbox.js';
import {fixtureConfig,userA,ProviderDouble,sign} from './payment-fixtures.js';
import {readPaymentDrain} from '../scripts/lib/payment-deployment.js';
test('strict release stays blocked for abandoned orders; late signed captures survive migration and restart without duplicate grants',async t=>{
 assert.match(process.env.ROOMWORK_DISPOSABLE_DB??'',/^roomwork_production_[a-f0-9]{32}$/);
 const pool=createDatabasePool();t.after(()=>pool.end());await migrateDatabase(pool);await migrateDatabase(pool,new URL('../production-migrations/',import.meta.url));
 await pool.query('INSERT INTO users(id,email,google_sub) VALUES($1,$2,$1)',[userA.id,userA.email]);
 const cfg={...fixtureConfig(),mode:'live',keyId:'rzp_live_SYNTHETIC',merchantId:'acc_Synthetic'},repo=new PostgresLivePaymentRepository(pool,cfg.stagingId),provider=new ProviderDouble();
 let service=new LivePaymentService(cfg,repo,provider);
 const p=await service.create(userA,{saveProgress:true,planId:'starter',idempotencyKey:'strict_abandoned_order_0001'});
 // Age is test-only data; it must not be a reason to change any financial state.
 await pool.query("UPDATE live_payment_purchases SET created_at=now()-interval '30 days' WHERE id=$1",[p.id]);
 await repo.pauseOrders(true);const original=(await pool.query('SELECT * FROM live_payment_purchases')).rows;
 assert.equal((await readPaymentDrain(pool)).live.blocking,1);
 await service.status(userA,p.id);assert.deepEqual((await pool.query('SELECT * FROM live_payment_purchases')).rows,original);
 assert.equal((await pool.query('SELECT count(*)::int n FROM credit_ledger')).rows[0].n,0);
 service=new LivePaymentService(cfg,new PostgresLivePaymentRepository(pool,cfg.stagingId),provider);
 const payment=provider.capture(p,{captured:false,status:'authorized'});
 const inbox=new WebhookInbox(pool,'live',JSON.stringify([cfg.stagingId,cfg.merchantId]));await inbox.ready();
 const deliver=async(kind,id)=>{const raw=Buffer.from(JSON.stringify({event:kind,account_id:cfg.merchantId,payload:{payment:{entity:{id:payment.id}}}}));return service.webhook(raw,sign(raw,cfg.webhookSecret),id,inbox);};
 await deliver('payment.authorized','strict_authorized');await processNext(inbox,service,{warn(){},error(){}});
 assert.equal((await readPaymentDrain(pool)).live.blocking,1);assert.equal((await pool.query('SELECT count(*)::int n FROM credit_ledger')).rows[0].n,0);
 payment.status='captured';payment.captured=true;await deliver('payment.captured','strict_late_capture');await processNext(inbox,service,{warn(){},error(){}});
 assert.equal((await service.status(userA,p.id)).granted,true);
 assert.equal((await deliver('payment.captured','strict_late_capture')).duplicate,true);
 service=new LivePaymentService(cfg,new PostgresLivePaymentRepository(pool,cfg.stagingId),provider);
 await service.status(userA,p.id);const strict=await readPaymentDrain(pool);
 assert.equal(strict.live.blocking,0);assert.equal(strict.live.pendingEvents,0);
 assert.equal((await pool.query("SELECT count(*)::int n FROM credit_ledger WHERE data->>'event'='live_payment_granted'")).rows[0].n,1);
 assert.equal(await repo.ordersPaused(),true);await assert.rejects(()=>service.create(userA,{saveProgress:true,planId:'starter',idempotencyKey:'strict_still_paused_000001'}),{statusCode:503});
 assert.deepEqual(await migrateDatabase(pool),[]);
});
