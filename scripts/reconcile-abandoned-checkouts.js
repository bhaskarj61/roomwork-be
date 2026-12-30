// Operator-only, dry-run by default. No order creation, capture, refund or credit writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {AbandonedCheckoutReconciler} from '../src/payments/abandoned-checkout.js';

export async function runReconciliation({pool,config,provider,apply=false,confirmedService,limit=100}){
 assert.ok(config.enabled&&config.mode==='live'&&config.stagingId,'Verified Live configuration required');
 assert.ok(Number.isInteger(limit)&&limit>0&&limit<=100,'Bounded reconciliation required');
 if(apply){
  assert.equal(confirmedService,config.stagingId,'Explicit service confirmation required');
  const starts=(await pool.query('SELECT new_starts FROM production_beta_control WHERE singleton=true')).rows[0];
  const orders=(await pool.query('SELECT new_orders_paused FROM live_payment_runtime WHERE staging_id=$1',[config.stagingId])).rows[0];
  assert.equal(starts?.new_starts,false,'New starts must already be paused by the approved maintenance procedure');
  assert.equal(orders?.new_orders_paused,true,'New orders must already be paused by the approved maintenance procedure');
 }
 const rows=(await pool.query("SELECT id FROM live_payment_purchases WHERE staging_id=$1 AND data->>'status'='created' AND created_at<=now()-interval '24 hours' ORDER BY created_at,id LIMIT $2",[config.stagingId,limit+1])).rows;
 const reconciler=new AbandonedCheckoutReconciler(pool,config,provider),summary={dryRun:!apply,examined:Math.min(rows.length,limit),hasMore:rows.length>limit,eligible:0,classified:0,alreadyClassified:0,blocked:0};
 for(const {id} of rows.slice(0,limit)){
  try{
   const result=await reconciler.reconcile(id,{apply});
   if(!apply)summary.eligible++;else if(result.changed)summary.classified++;else summary.alreadyClassified++;
  }catch{summary.blocked++;} // No provider errors, identifiers or customer data in console output.
 }
 return summary;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 let pool;
 try{
  const args=process.argv.slice(2);assert.ok(args.every(a=>a==='--apply'||a.startsWith('--confirm-service=')),'Unknown option');
  const apply=args.includes('--apply'),confirmedService=args.find(a=>a.startsWith('--confirm-service='))?.slice('--confirm-service='.length);
  // Bootstrap intentionally verifies the CURRENTLY RUNNING checkout, not a future schema.
  // This allows reviewed maintenance code to run alongside the old release before restart.
  const current=process.cwd(),load=p=>import(pathToFileURL(resolve(current,p)).href),require=createRequire(resolve(current,'package.json'));
  const {readProductionRuntime,verifyProductionRuntime}=await load('src/production/runtime.js');
  const {readLivePaymentConfig,verifyLivePaymentDatabase}=await load('src/payments/live-config.js');
  const {createDatabasePool}=await load('src/infrastructure/database/pool.js');
  const runtime=readProductionRuntime();assert.equal(runtime.enabled,true,'Production identity required');
  const dsn=new URL(process.env.DATABASE_URL);
  assert.equal(dsn.hostname,'dpg-dcld39qfngtc73abgf6g-a','Unexpected production database host');
  pool=createDatabasePool();await verifyProductionRuntime(pool,runtime);
  const config=readLivePaymentConfig();assert.equal(config.databaseName,runtime.databaseName,'Payment database identity mismatch');
  await verifyLivePaymentDatabase(pool,config);
  const Razorpay=require('razorpay'),sdk=new Razorpay({key_id:config.keyId,key_secret:config.keySecret});
  if(sdk.api?.rq){sdk.api.rq.defaults.timeout=10000;sdk.api.rq.defaults.maxRedirects=0;}
  const summary=await runReconciliation({pool,config,apply,confirmedService,provider:{order:id=>sdk.orders.fetch(id),orderPaymentCollection:id=>sdk.orders.fetchPayments(id)}});
  console.log(JSON.stringify(summary));if(summary.blocked)process.exitCode=1;
 }catch{console.error('Reconciliation stopped safely. Verify identity, maintenance approval, provider availability and payment state. No credentials or customer records were logged.');process.exitCode=1;}
 finally{await pool?.end();}
}
