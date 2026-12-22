// Real PostgreSQL + synthetic provider. Only the review runner's disposable database.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {PostgresPlanRepository} from '../src/infrastructure/postgres-plan-repository.js';
import {PostgresPaymentRepository} from '../src/payments/repository.js';
import {TestPaymentService} from '../src/payments/service.js';
import {verifyPaymentDatabase} from '../src/payments/config.js';
import {fixtureConfig,userA,userB,ProviderDouble,callback,webhook} from './payment-fixtures.js';
const disposable=process.env.ROOMWORK_DISPOSABLE_DB;

test('isolated PostgreSQL Test purchases: atomic grants, concurrent delivery, restart and refunds',{skip:!disposable},async t=>{
  assert.match(disposable,/^roomwork_test_[a-f0-9]{32}$/);
  const pool=createDatabasePool();t.after(()=>pool.end());
  const actual=(await pool.query('SELECT current_database() AS name')).rows[0].name;assert.equal(actual,disposable);
  await migrateDatabase(pool);
  const config=fixtureConfig({ROOMWORK_PAYMENT_DATABASE_NAME:disposable});await verifyPaymentDatabase(pool,config);
  const evidence=[];
  async function setup(label) {
    const a={...userA,id:'a-'+label,email:'a@example.test'},b={...userB,id:'b-'+label,email:'b@example.test'};
    await pool.query('INSERT INTO users(id,email,google_sub) VALUES($1,$2,$3),($4,$5,$6)',[a.id,label+'-a@example.test','google-'+a.id,b.id,label+'-b@example.test','google-'+b.id]);
    const repo=new PostgresPaymentRepository(pool,config.stagingId),provider=new ProviderDouble(),service=new TestPaymentService(config,repo,provider),plans=new PostgresPlanRepository(pool);
    return {a,b,repo,provider,service,plans};
  }
  async function balance(plans,a){const s=await plans.getState(a.id);return{planId:s.planId,available:s.availableInterviews,used:s.usedInterviews,reserved:s.reservedInterviews};}
  await t.test('Starter, concurrent callbacks/webhooks, missing callback and restart',async()=>{
    for(const[planId,credits]of[['starter',1]]){
      const f=await setup(planId),before=await balance(f.plans,f.a);
      const orders=await Promise.all(Array.from({length:5},()=>f.service.create(f.a,{saveProgress:true,planId,idempotencyKey:'pg_repeated_token_0001'})));
      assert.equal(f.provider.calls.filter(x=>x==='create').length,1);
      const p=orders.find(x=>x.orderId),pay=f.provider.capture(p);
      await Promise.all([
        ...Array.from({length:4},(_,i)=>f.service.webhook(...webhook('payment.captured',pay,config,'evt_'+planId+'_'+i))),
        f.service.verify(f.a,p.id,callback(p,pay,config)),f.service.status(f.a,p.id)
      ]);
      const after=await balance(f.plans,f.a);assert.equal(after.available,credits);
      const grant=await pool.query("SELECT data FROM credit_ledger WHERE user_id=$1 AND data->>'event'='test_payment_granted'",[f.a.id]);assert.equal(grant.rowCount,1);assert.equal(grant.rows[0].data.credits,credits);
      await assert.rejects(f.service.status(f.b,p.id),{statusCode:404});assert.equal((await balance(f.plans,f.b)).available,1);
      const restart=new TestPaymentService(config,new PostgresPaymentRepository(pool,config.stagingId),f.provider);
      assert.equal((await restart.status(f.a,p.id)).granted,true);assert.deepEqual(await balance(f.plans,f.a),after);
      evidence.push({case:planId+' concurrent/restart',before,after,providerCreateCalls:1,grantLedgerRows:1,otherOwnerDenied:true,provider:'synthetic double; real PostgreSQL'});
    }
  });
  await t.test('an active free interview retains its reservation and free history during purchase',async()=>{
    const f=await setup('activefree');
    const reservation=await f.plans.reserveTrial(f.a.id,'free-interview-in-progress');
    assert.equal(reservation.planId,'free_trial');
    const before=await balance(f.plans,f.a),p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_activefree_token_0001'});
    f.provider.capture(p);await f.service.status(f.a,p.id);
    const actual=(await pool.query('SELECT data FROM credit_reservations WHERE session_id=$1',['free-interview-in-progress'])).rows[0].data;
    assert.deepEqual(actual,reservation);assert.equal((await balance(f.plans,f.a)).available,1);
    assert.equal(await f.plans.consumeTrial(f.a.id,reservation.sessionId),true);
    assert.equal(await f.plans.consumeTrial(f.a.id,reservation.sessionId),true);
    const account=(await pool.query('SELECT account FROM credit_accounts WHERE user_id=$1',[f.a.id])).rows[0].account;
    assert.equal(account.trialGranted,1);assert.equal(account.trialConsumed,1);assert.equal(account.pack.granted,1);assert.equal(account.pack.consumed,0);
    evidence.push({case:'active free interview unaffected',before,after:await balance(f.plans,f.a),originalReservationUnchanged:true,freeConsumedExactlyOnce:true,purchasedCreditUntouched:true});
  });
  await t.test('authorized-only, failure, wrong signature/price/currency/owner are non-granting',async()=>{
    const f=await setup('rejects'),before=await balance(f.plans,f.a),p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_rejects_token_0001'}),pay=f.provider.capture(p,{status:'authorized',captured:false});
    assert.equal((await f.service.verify(f.a,p.id,callback(p,pay,config))).granted,false);
    pay.status='failed';assert.equal((await f.service.status(f.a,p.id)).granted,false);
    await assert.rejects(f.service.verify(f.b,p.id,callback(p,pay,config)),{statusCode:404});
    await assert.rejects(f.service.verify(f.a,p.id,{...callback(p,pay,config),razorpay_signature:'0'.repeat(64)}),{statusCode:400});
    for(const patch of[{amount:1},{currency:'USD'}]){const original={...pay};Object.assign(pay,patch);await assert.rejects(f.service.status(f.a,p.id),{statusCode:409});Object.assign(pay,original);}
    assert.deepEqual(await balance(f.plans,f.a),before);evidence.push({case:'rejections',before,after:before,grants:0});
  });
  await t.test('lost order response is reconciled by unique receipt after adapter restart',async()=>{
    const f=await setup('ambiguous');f.provider.ambiguous=true;
    const p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_ambiguous_token_0001'});assert.equal(p.status,'creation_uncertain');
    const restart=new TestPaymentService(config,new PostgresPaymentRepository(pool,config.stagingId),f.provider),r=await restart.status(f.a,p.id);assert.ok(r.orderId);f.provider.capture(r);
    assert.equal((await restart.status(f.a,p.id)).granted,true);assert.equal(f.provider.calls.filter(x=>x==='create').length,1);evidence.push({case:'ambiguous create and missed callback',providerCreateCalls:1,after:await balance(f.plans,f.a)});
  });
  await t.test('failed database commit rolls back both grant and purchase, then recovers once',async()=>{
    const f=await setup('commit'),p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_commit_token_0001'}),pay=f.provider.capture(p),before=await balance(f.plans,f.a);
    let fault=true;
    const failingPool={...pool,connect:async()=>{const c=await pool.connect();return{query:async(sql,args)=>{if(sql==='COMMIT'&&fault){fault=false;throw Error('Injected commit failure before submission');}return c.query(sql,args);},release:()=>c.release()};}};
    const failed=new PostgresPaymentRepository(failingPool,config.stagingId);
    await assert.rejects(failed.settle(p.id,pay,[]),/Injected commit failure/);
    assert.deepEqual(await balance(f.plans,f.a),before);assert.equal((await f.repo.get(p.id)).grantApplied,false);
    assert.equal((await f.service.status(f.a,p.id)).granted,true);assert.equal((await balance(f.plans,f.a)).available,1);evidence.push({case:'commit failure atomicity',before,after:await balance(f.plans,f.a),grantRows:(await pool.query("SELECT id FROM credit_ledger WHERE user_id=$1 AND data->>'event'='test_payment_granted'",[f.a.id])).rowCount});
  });
  await t.test('full unused refund preserves unrelated grant/free history and is irreversible',async()=>{
    const f=await setup('refund'),before=await balance(f.plans,f.a);await f.plans.grantLocalPack(f.a.id,'unrelated');
    const p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_refund_token_0001'}),pay=f.provider.capture(p);await f.service.status(f.a,p.id);assert.equal((await balance(f.plans,f.a)).available,6);
    f.provider.refund(p,pay);await Promise.all([f.service.webhook(...webhook('refund.processed',pay,config,'evt_pg_refund')),f.service.status(f.a,p.id)]);
    assert.equal((await balance(f.plans,f.a)).available,5);assert.equal((await f.service.status(f.a,p.id)).status,'refunded');
    await f.service.webhook(...webhook('payment.captured',pay,config,'evt_pg_late_capture'));assert.equal((await balance(f.plans,f.a)).available,5);
    const ledger=await pool.query("SELECT data FROM credit_ledger WHERE user_id=$1 AND data->>'event'='test_payment_refunded'",[f.a.id]);assert.equal(ledger.rowCount,1);assert.equal(ledger.rows[0].data.credits,-1);evidence.push({case:'full unused refund',before,after:await balance(f.plans,f.a),unrelatedCreditsPreserved:5,refundLedgerRows:1});
  });
  await t.test('refund before capture never grants; pending/failure/partial/used/reserved are contained',async()=>{
    for(const mode of['before','pending','failed','partial','used','reserved']){
      const f=await setup('refund-'+mode),p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_refund_matrix_0001'}),pay=f.provider.capture(p);
      if(['partial','used','reserved','failed'].includes(mode))await f.service.status(f.a,p.id);
      if(mode==='used'){await f.plans.reserveTrial(f.a.id,'used-session');await f.plans.consumeTrial(f.a.id,'used-session');}
      if(mode==='reserved')await f.plans.reserveTrial(f.a.id,'reserved-session');
      const before=await balance(f.plans,f.a);f.provider.refund(p,pay,mode==='pending'?'pending':mode==='failed'?'failed':'processed',mode==='partial'?100:p.amount);
      const r=await f.service.status(f.a,p.id),after=await balance(f.plans,f.a);
      if(mode==='before'){assert.equal(r.status,'refunded');assert.equal(after.available,1);}
      if(mode==='pending'){assert.equal(r.status,'refund_pending');assert.equal(after.available,1);}
      if(mode==='failed'){assert.equal(r.status,'granted');assert.deepEqual(after,before);}
      if(['partial','used','reserved'].includes(mode)){assert.equal(r.status,'manual_review');assert.deepEqual(after,before);}
      evidence.push({case:'refund '+mode,before,after,status:r.status});
    }
  });
  await t.test('pausing accepts in-flight signed events and rejects new intent creation',async()=>{
    const f=await setup('paused'),p=await f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_paused_token_0001'}),pay=f.provider.capture(p),paused=new TestPaymentService({...config,paused:true},f.repo,f.provider);
    await f.repo.pauseOrders(true);assert.equal((await f.service.capabilities(f.a)).paused,true);await assert.rejects(f.service.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_runtime_pause_token_0001'}),{statusCode:503});
    await assert.rejects(paused.create(f.a,{saveProgress:true,planId:'starter',idempotencyKey:'pg_new_paused_token_0001'}),{statusCode:503});await paused.webhook(...webhook('payment.captured',pay,config,'evt_pg_paused'));assert.equal((await balance(f.plans,f.a)).available,1);assert.equal((await f.repo.get(p.id)).grantApplied,true);evidence.push({case:'paused new orders',after:await balance(f.plans,f.a),inFlightGrantConfirmed:true});await f.repo.pauseOrders(false);assert.equal((await f.service.capabilities(f.a)).paused,false);
  });
  await fs.mkdir('../outputs/staging-review/evidence',{recursive:true});await fs.writeFile('../outputs/staging-review/evidence/payment-postgres.json',JSON.stringify({database:'uniquely named disposable PostgreSQL database; removed by runner',provider:'synthetic double; no Razorpay transactions',evidence},null,2));
});
