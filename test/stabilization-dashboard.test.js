import test from 'node:test';import assert from 'node:assert/strict';import Fastify from 'fastify';
import {range} from '../src/growth/schema.js';import {aggregateGrowth} from '../src/growth/summary.js';import {growthRoutes} from '../src/growth/routes.js';import {installReliability} from '../src/reliability/store.js';import {fixture} from './fixtures/stabilization-growth.js';
const now=Date.parse('2026-12-30T12:00:00Z');
const filter=(d,r)=>({...d,visits:d.visits.filter(v=>Date.parse(v.started_at)>=Date.parse(r.from)&&Date.parse(v.started_at)<Date.parse(r.to)),events:d.events.filter(e=>Date.parse(e.occurred_at)>=Date.parse(r.from)&&Date.parse(e.occurred_at)<Date.parse(r.to))});
test('IST midnight buckets include start and exclude next midnight; custom includes both calendar days',()=>{
 const d=fixture(now);for(const [q,expected]of [[{days:'1'},[3,3,1,3,1,1,9900]],[{days:'yesterday'},[2,2,1,1,0,0,0]],[{days:'7'},[5,5,2,4,1,1,9900]],[{days:'custom',from:'2026-12-29',to:'2026-12-30'},[5,5,2,4,1,1,9900]]]){
 const r=range(q,new Date(now)),s=aggregateGrowth(filter(d,r),r,now);assert.deepEqual([s.top.visitors,s.top.newAccounts,s.top.completed,s.health.successfulConnections,s.health.neutral,s.health.technicalFailures,s.money.netPaise],expected);
 assert.equal(s.health.reconnected,q.days==='yesterday'?0:1);assert.equal(s.health.neutralIntentional,q.days==='yesterday'?0:1);assert(s.journey.rows.every(x=>x.denominator===expected[0]));assert.equal(s.business.unattributedRegistrations,0);assert.equal(s.money.aiPaise,null);
 }
 assert.equal(range({days:'1'},new Date('2026-12-30T18:29:59.999Z')).start,'2026-12-30');assert.equal(range({days:'1'},new Date('2026-12-30T18:30:00Z')).start,'2026-12-31');
});
test('empty valid range keeps zeros separate from unavailable rates and missing AI costs',()=>{const r=range({from:'2026-12-01',to:'2026-12-01'},new Date(now)),s=aggregateGrowth(filter(fixture(now),r),r,now);assert.equal(s.top.newAccounts,0);assert.equal(s.health.attempts,0);assert.equal(s.health.reportSuccessPercent,null);assert.equal(s.money.aiPaise,null);assert.equal(s.journey.rows[0].count,0);assert.equal(s.journey.rows[0].ratePercent,null);});
test('invalid dates and >90 inclusive days are rejected; leap calendar and 90 days validated',()=>{for(const q of [{from:'2026-12-30',to:'2026-12-29'},{from:'2026-02-30',to:'2026-03-01'},{from:'2026-10-01',to:'2026-12-30'},{from:'2027-01-01',to:'2027-01-01'}])assert.throws(()=>range(q,new Date(now)),{statusCode:400});assert.equal(range({from:'2026-10-02',to:'2026-12-30'},new Date(now)).start,'2026-10-02');});
test('actual Growth route rejects invalid ranges and unauthorized accounts before storage; aggregate output is content-free',async()=>{
 const app=Fastify();let reads=0;app.addHook('onRequest',async req=>req.user=req.headers.authorization?{id:'offline',email:req.headers.authorization}:null);
 await app.register(growthRoutes,{prefix:'/v1',origin:'https://interviewkite.com',adminEmails:['founder@example.test'],store:{read:async r=>{reads++;return filter(fixture(now),r);}}});
 assert.equal((await app.inject('/v1/admin/growth')).statusCode,401);assert.equal((await app.inject({url:'/v1/admin/growth',headers:{authorization:'other@example.test'}})).statusCode,403);assert.equal(reads,0);
 assert.equal((await app.inject({url:'/v1/admin/growth?from=2026-12-30&to=2026-12-29',headers:{authorization:'founder@example.test'}})).statusCode,400);assert.equal(reads,0);
 const response=await app.inject({url:'/v1/admin/growth?from=2026-12-29&to=2026-12-30',headers:{authorization:'founder@example.test'}});assert.equal(response.statusCode,200);assert.equal(reads,1);assert(!/offline-today|session-today|visit-today|paymentId|transcript|founder@/.test(response.body));await app.close();
});
test('database monitoring failure does not block or alter successful interview HTTP response',async()=>{
 const app=Fastify(),pool={connect:async()=>{throw Error('Injected monitoring outage');}};app.addHook('onRequest',async req=>req.user={id:'offline'});const store=await installReliability(app,{pool,origin:'https://interviewkite.com'});app.post('/v1/sessions',async()=>({id:'22bc41f8-063e-4e39-8c42-f0d173f21951',maxDurationSeconds:240}));const r=await app.inject({method:'POST',url:'/v1/sessions',payload:{}});assert.equal(r.statusCode,200);assert.equal(r.json().maxDurationSeconds,240);await new Promise(setImmediate);assert.equal(store.busy,false);assert.equal(store.queue.length,0);await app.close();
});

test('a full diagnostic queue drains in bounded dropped batches when connection acquisition repeatedly fails',async()=>{
 const {ReliabilityStore}=await import('../src/reliability/store.js');let attempts=0;const store=new ReliabilityStore({connect:async()=>{attempts++;throw Error('Injected outage');}});for(let i=0;i<80;i++)store.enqueue('offline',{setup:'22bc41f8-063e-4e39-8c42-f0d173f21951',kind:'microphone_denied',at:Date.now()});assert.equal(store.queue.length,64);for(let i=0;i<6;i++)await new Promise(setImmediate);assert.equal(store.queue.length,0);assert.equal(store.busy,false);assert.equal(attempts,4);
});
