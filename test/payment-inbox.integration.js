// Standalone contract test. No application DSN, network provider, or account is used.
import assert from 'node:assert/strict';
import test from 'node:test';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {mkdtemp,realpath} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import Fastify from 'fastify';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {TestPaymentService} from '../src/payments/service.js';
import {LivePaymentService} from '../src/payments/live-service.js';
import {PostgresPaymentRepository} from '../src/payments/repository.js';
import {PostgresLivePaymentRepository} from '../src/payments/live-repository.js';
import {installProductionSite} from '../src/production/site.js';
import {testPaymentRoutes} from '../src/payments/routes.js';
import {WebhookInbox,processNext} from '../src/payments/webhook-inbox.js';

const secret=()=>randomBytes(20).toString('hex');
const signature=(raw,key)=>createHmac('sha256',key).update(raw).digest('hex');
const waitFor=async fn=>{
  for(let i=0;i<160;i++){if(await fn())return;await delay(25);}
  assert.fail('Expected database state did not arrive');
};
const host='127.0.0.1';
async function localDb(t) {
  // Sandboxed macOS cannot initialise embedded shared memory. The approved harness
  // creates a uniquely named disposable database on the existing loopback server.
  if (process.env.ROOMWORK_DISPOSABLE_DB) {
    const name=process.env.ROOMWORK_DISPOSABLE_DB;
    assert.match(name,/^roomwork_production_[a-f0-9]+$/);
    const dsn=new URL(process.env.DATABASE_URL);
    assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/'+name);
    const pool=new pg.Pool({connectionString:dsn.href,max:8});
    t.after(()=>pool.end());
    assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,name);
    await migrateDatabase(pool);
    const prod=new URL('../production-migrations/',import.meta.url);
    await migrateDatabase(pool,prod);
    assert.deepEqual(await migrateDatabase(pool),[]);assert.deepEqual(await migrateDatabase(pool,prod),[]);
    return pool;
  }
  for(const k of Object.keys(process.env)) if(/^(PG|DATABASE_|ROOMWORK_|RAZORPAY_)/.test(k))delete process.env[k];
  const server=createServer();server.listen(0,host);await once(server,'listening');
  const {port}=server.address();server.close();await once(server,'close');
  const dir=await mkdtemp(join(tmpdir(),'ik-inbox-'));
  const user='ik_fixture',password=secret();
  const db=new EmbeddedPostgres({databaseDir:dir,user,password,port,persistent:false,
    authMethod:'scram-sha-256',autoRehydrateSymlinks:true,postgresFlags:['-h',host,'-c','unix_socket_directories='],
    onLog(){},onError(){}});
  await db.initialise();await db.start();
  const pool=new pg.Pool({host,port,user,password,database:'postgres',ssl:false,connectionTimeoutMillis:3000});
  t.after(async()=>{await pool.end();await db.stop()});
  const p=await pool.query("SELECT current_setting('data_directory') AS dir,current_setting('listen_addresses') AS addr");
  assert.equal(await realpath(p.rows[0].dir),await realpath(dir));assert.equal(p.rows[0].addr,host);
  await migrateDatabase(pool);
  const prod=new URL('../production-migrations/',import.meta.url);
  await migrateDatabase(pool,prod);
  assert.deepEqual(await migrateDatabase(pool),[]);assert.deepEqual(await migrateDatabase(pool,prod),[]);
  return pool;
}

test('isolated PostgreSQL, real Fastify routes, signed fixtures, stubbed provider', {timeout:90000},async t=>{
  const pool=await localDb(t);
  for(const mode of ['test','live'])await t.test(mode+' path with synthetic credentials',async t=>{
    const isLive=mode==='live', table=mode+'_payment_events';
    const user={id:randomUUID(),email:mode+'@example.test'};
    await pool.query("INSERT INTO users(id,email,google_sub) VALUES($1,$2,$1)",[user.id,user.email]);
    const config={mode,stagingId:'test-run-'+mode,enabled:true,testers:[user.email],webhookSecret:secret(),keySecret:secret(),
      offers:[{id:'starter',pricePaise:9900,interviewCredits:1,maxDurationSeconds:900}],merchantId:isLive?'acc_fixture':undefined};
    const repo=isLive?new PostgresLivePaymentRepository(pool,config.stagingId):new PostgresPaymentRepository(pool,config.stagingId);
    let blocked, state='authorized', refunds=[], calls=0;
    const provider={
      createOrder:async p=>({id:'order_'+mode,receipt:p.receipt,amount:p.amount,currency:'INR'}),
      payment:async id=>{calls++;if(blocked)await blocked;return {id,status:id==='pay_late'?'failed':state,order_id:'order_'+mode,amount:9900,
        currency:'INR',captured:state==='captured'&&id!=='pay_late',amount_refunded:state==='refunded'?9900:0}},
      refunds:async()=>structuredClone(refunds)
    };
    const service=isLive?new LivePaymentService(config,repo,provider):new TestPaymentService(config,repo,provider);
    const p=await service.create(user,{planId:'starter',idempotencyKey:randomUUID(),saveProgress:true});
    config.paused=true;
    const route='/v1/payments/webhook/'+mode;
    async function boot(){
      const app=Fastify();
      if(isLive)await installProductionSite(app,{origin:'https://interviewkite.com',buildId:'offline-fixture',testers:[],publicAccess:false});
      await app.register(testPaymentRoutes,{prefix:'/v1',service,webOrigin:'https://example.test',mode});
      await app.ready();return app;
    }
    let app=await boot();
    let unblock;
    t.after(async()=>{unblock?.();await app.close()});
    const packet=(kind='payment.captured',payment='pay_known',account='acc_fixture',extra={})=>{
      const payload={payment:{entity:{id:payment}}};
      if(kind.startsWith('refund.'))payload.refund={entity:{id:'rfnd_known',payment_id:payment}};
      return Buffer.from(JSON.stringify({event:kind,account_id:account,payload,...extra},null,2)+'\n');
    };
    function send(id,bytes,sig=signature(bytes,config.webhookSecret),url=route){
      return app.inject({url,method:'POST',headers:{host:'interviewkite.com','content-type':'application/json; charset=utf-8',
        'x-razorpay-event-id':id,'x-razorpay-signature':sig},payload:bytes});
    }
    const getEvent=async id=>(await pool.query('SELECT * FROM '+table+' WHERE event_id=$1',[id])).rows[0];
    const credits=async()=>Number((await pool.query('SELECT coalesce(sum((data->>\'credits\')::int),0) AS net FROM credit_ledger WHERE user_id=$1',[user.id])).rows[0].net);
    const count=async()=>Number((await pool.query('SELECT count(*) AS total FROM credit_ledger WHERE user_id=$1',[user.id])).rows[0].total);
    const scope=JSON.stringify([config.stagingId,config.merchantId??null]);
    const inbox=new WebhookInbox(pool,mode,scope);
    const bytes=packet();
    await t.test('wrong path, tamper, missing event, malformed and cross-account requests never enter inbox',async()=>{
      assert.equal((await send('e',bytes,undefined,route+'x')).statusCode,isLive?403:404);
      assert.equal((await send('e',bytes.subarray(0,-1),signature(bytes,config.webhookSecret))).statusCode,400);
      assert.equal((await send('',bytes)).statusCode,400);
      assert.equal((await send('e',Buffer.from('{'))).statusCode,400);
      assert.equal((await send('e',Buffer.alloc(65537))).statusCode,413);
      assert.equal((await send('e',packet('refund.processed','pay_known','acc_fixture',{payload:{payment:{entity:{id:'pay_known'}}}}))).statusCode,400);
      if(isLive)assert.equal((await send('e',packet('payment.captured','pay_known','acc_other'))).statusCode,409);
      assert.equal(await getEvent('e'),undefined);assert.equal(calls,0);
    });
    if(isLive)await t.test('production site rejects aliases, Test callbacks and unsigned checkout changes',async()=>{
      for(const [host,url,code] of [
        ['www.interviewkite.com',route,400],['another.invalid',route,421],
        ['interviewkite.com','/v1/payments/webhook/test',403],['interviewkite.com','/v1/payments/orders',403]]){
        const r=await app.inject({url,method:'POST',headers:{host,'content-type':'application/json',
          'x-razorpay-event-id':'rejected','x-razorpay-signature':signature(bytes,config.webhookSecret)},payload:bytes});
        assert.equal(r.statusCode,code);
      }
      assert.equal(await getEvent('rejected'),undefined);
    });
    await t.test('durably accepted before provider unblocks, duplicate body conflict rejected',async()=>{
      blocked=new Promise(resolve=>{unblock=resolve});
      const t0=performance.now();const r=await send('capture',bytes);
      assert.equal(r.statusCode,200);assert.equal(r.json().queued,true);
      assert.ok(performance.now()-t0<4500);
      await waitFor(()=>calls===1);
      assert.equal((await getEvent('capture')).processed,false);
      assert.equal((await send('capture',bytes)).statusCode,200);
      assert.equal((await send('capture',packet('payment.failed'))).statusCode,409);
      assert.equal(await credits(),0);unblock();blocked=null;
    });
    await t.test('premature capture remains pending after authorized fetch and after process restart',async()=>{
      await waitFor(async()=> (await getEvent('capture')).last_failure==='not_ready');
      await app.close();
      assert.equal(await credits(),0);
      state='captured';await pool.query("UPDATE "+table+" SET next_attempt_at=now() WHERE event_id='capture'");
      assert.equal(await new WebhookInbox(pool,mode,'different-scope').claim(),undefined);
      app=await boot();
      await waitFor(async()=> (await getEvent('capture')).processed);
      assert.equal(await credits(),1);assert.equal(await count(),1);
      assert.equal((await send('capture',bytes)).json().duplicate,true);
    });
    await t.test('concurrent redelivery, distinct event and callback settle one grant',async()=>{
      const result=await Promise.all([send('capture2',bytes),send('capture2',bytes),
        service.verify(user,p.id,{razorpay_order_id:p.orderId,razorpay_payment_id:'pay_known',
          razorpay_signature:signature(p.orderId+'|pay_known',config.keySecret)})]);
      assert.equal(result[0].statusCode,200);assert.equal(result[1].statusCode,200);
      await waitFor(async()=> (await getEvent('capture2')).processed);
      assert.equal(await count(),1);assert.equal(await credits(),1);
    });
    await t.test('stale refund API and wrong refund ID remain retryable, correct refund reverses once',async()=>{
      const r=packet('refund.processed');
      refunds=[{id:'rfnd_other',payment_id:'pay_known',amount:9900,status:'processed'}];
      assert.equal((await send('refund',r)).statusCode,200);
      await waitFor(async()=> (await getEvent('refund')).last_failure==='not_ready');
      assert.equal(await credits(),1);
      refunds[0].id='rfnd_known';state='refunded';
      await pool.query("UPDATE "+table+" SET next_attempt_at=now() WHERE event_id='refund'");
      await processNext(inbox,service,app.log);
      await waitFor(async()=> (await getEvent('refund')).processed);
      assert.equal((await send('refund',r)).json().duplicate,true);
      assert.equal(await credits(),0);assert.equal(await count(),2);
    });
    await t.test('late failure from another payment and late capture never restore credits',async()=>{
      await send('late',packet('payment.failed','pay_late'));await send('late2',bytes);
      await waitFor(async()=> (await getEvent('late')).processed && (await getEvent('late2')).processed);
      assert.equal(await credits(),0);assert.equal(await count(),2);
      assert.equal((await repo.get(p.id,user.id)).status,'refunded');
    });
    await t.test('no early completion if the provider order is not yet bound',async()=>{
      await pool.query('UPDATE '+mode+'_payment_purchases SET provider_order_id=NULL WHERE id=$1',[p.id]);
      await send('unbound',bytes);await waitFor(async()=> (await getEvent('unbound')).last_failure==='not_ready');
      await pool.query('UPDATE '+mode+'_payment_purchases SET provider_order_id=$2 WHERE id=$1',[p.id,p.orderId]);
      await pool.query("UPDATE "+table+" SET next_attempt_at=now() WHERE event_id='unbound'");
      await processNext(inbox,service,app.log);
      await waitFor(async()=> (await getEvent('unbound')).processed);
      assert.equal(await count(),2);
    });
    await t.test('a signed refund ahead of provider reads blocks new credits from status, callback and capture',async()=>{
      const order='order_early'+mode, pay='pay_early'+mode;
      provider.createOrder=async p=>({id:order,amount:9900,receipt:p.receipt,currency:'INR'});
      const earlyPayment={id:pay,status:'captured',captured:true,order_id:order,amount:9900,currency:'INR',amount_refunded:0};
      const otherFetch=provider.payment;
      provider.payment=async id=>id===pay?earlyPayment:otherFetch(id);
      provider.orderPayments=async()=>[earlyPayment];
      refunds=[];config.paused=false;
      const fresh=await service.create(user,{planId:'starter',idempotencyKey:randomUUID(),saveProgress:true});
      config.paused=true;
      assert.equal((await send('earlyrefund',packet('refund.processed',pay))).statusCode,200);
      await waitFor(async()=> (await getEvent('earlyrefund')).last_failure==='not_ready');
      await assert.rejects(service.verify(user,fresh.id,{razorpay_order_id:order,razorpay_payment_id:pay,
        razorpay_signature:signature(order+'|'+pay,config.keySecret)}),{statusCode:503});
      await assert.rejects(service.status(user,fresh.id),{statusCode:503});
      await send('earlycapture',packet('payment.captured',pay));
      await waitFor(async()=> (await getEvent('earlycapture')).last_failure==='not_ready');
      assert.equal(await credits(),0);assert.equal(await count(),2);
      refunds=[{id:'rfnd_known',payment_id:pay,amount:9900,status:'processed'}];
      earlyPayment.status='refunded';earlyPayment.amount_refunded=9900;
      await pool.query("UPDATE "+table+" SET next_attempt_at=now() WHERE event_id IN ('earlyrefund','earlycapture')");
      await processNext(inbox,service,app.log);await processNext(inbox,service,app.log);
      await waitFor(async()=> (await getEvent('earlyrefund')).processed && (await getEvent('earlycapture')).processed);
      assert.equal((await repo.get(fresh.id,user.id)).status,'refunded');
      assert.equal(await credits(),0);assert.equal(await count(),2);
    });
    await t.test('an expired lease can be reclaimed once and an older worker cannot finish it',async()=>{
      await app.close();
      const e={event_id:'lease',payment_id:'pay_known',kind:'payment.captured',body_digest:'a'.repeat(64)};
      await inbox.accept(e);
      const jobs=(await Promise.all([inbox.claim(),inbox.claim()])).filter(Boolean);
      assert.equal(jobs.length,1);assert.equal(jobs[0].attempt_count,1);
      await pool.query("UPDATE "+table+" SET next_attempt_at=now() WHERE event_id='lease'");
      const next=await inbox.claim();assert.equal(next.attempt_count,2);
      await inbox.finish(jobs[0]);assert.equal((await getEvent('lease')).processed,false);
      await inbox.finish(next);assert.equal((await getEvent('lease')).processed,true);
    });
    await t.test('exhausted retries park the event for review, redelivery cannot silently restart it',async()=>{
      const e={event_id:'park',payment_id:'pay_known',kind:'payment.captured',body_digest:'a'.repeat(64)};
      await inbox.accept(e);
      await pool.query("UPDATE "+table+" SET attempt_count=19 WHERE event_id='park'");
      const last=await inbox.claim();
      assert.equal(last.attempt_count,20);assert.equal(await inbox.finish(last,'not_ready'),false);
      const again=await inbox.accept(e);
      assert.equal(again.processed,false);assert.equal(again.next_attempt_at,null);
      assert.equal(await inbox.claim(),undefined);assert.equal(await count(),2);
      app=await boot();
    });
    await t.test('a failed inbox write returns non-2xx so Razorpay can retry',async()=>{
      await pool.query('ALTER TABLE '+table+' RENAME TO '+table+'_down');
      try {assert.equal((await send('offline',bytes)).statusCode,500)}
      finally {await pool.query('ALTER TABLE '+table+'_down RENAME TO '+table)}
      assert.equal(await getEvent('offline'),undefined);
    });
  });
});
