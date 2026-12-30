import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import Fastify from 'fastify';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {importAuthData} from '../src/infrastructure/database/import-auth.js';
import {PostgresAuthRepository} from '../src/infrastructure/postgres-auth-repository.js';
import {AuthService,readSessionCookie} from '../src/application/auth-service.js';
import {authRoutes} from '../src/routes/auth.js';
const future=()=>new Date(Date.now()+3600000).toISOString();
const hash=t=>createHash('sha256').update(t).digest('hex');

test('PostgreSQL authentication integration (isolated temporary schema)',async t=>{
 const admin=createDatabasePool();const schema='roomwork_test_'+randomUUID().replaceAll('-','');
 await admin.query(`CREATE SCHEMA ${schema}`);
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`,max:5});
 t.after(async()=>{await pool.end();await admin.query(`DROP SCHEMA ${schema} CASCADE`);await admin.end();});
 const repo=new PostgresAuthRepository(pool);
 await t.test('migration is repeatable and creates the relational schema',async()=>{assert.deepEqual(await migrateDatabase(pool),['001_auth.sql', '002_credits.sql', '003_readiness.sql', '004_test_payments.sql', '008_test_webhook_inbox.sql', '011_growth.sql', '012_google_ads.sql', '013_reliability.sql']);assert.deepEqual(await migrateDatabase(pool),[]);});
 await t.test('Google identities are unique and cannot link to another user',async()=>{
   const a=await repo.createGoogleUser({email:'a@example.test',googleSub:'sub-a'});
   assert.ok(a.id);assert.equal((await repo.findUserById(a.id)).email,a.email);
   assert.equal(await repo.createGoogleUser({email:'a@example.test',googleSub:'other'}),null);
   assert.equal(await repo.createGoogleUser({email:'b@example.test',googleSub:'sub-a'}),null);
   await repo.createUser({email:'b@example.test',passwordHash:'legacy',passwordSalt:'legacy'});
   assert.equal(await repo.attachGoogleIdentity('b@example.test','sub-a'),null);
   assert.equal((await repo.attachGoogleIdentity('b@example.test','sub-b')).googleSub,'sub-b');
   assert.equal(await repo.attachGoogleIdentity('a@example.test','sub-b'),null);
 });
 await t.test('session expiry, logout and foreign-key enforcement',async()=>{
   const a=await repo.findUserByEmail('a@example.test');
   await repo.createSession({userId:a.id,tokenHash:hash('valid'),expiresAt:future()});
   await repo.createSession({userId:a.id,tokenHash:hash('expired'),expiresAt:new Date(Date.now()-1000).toISOString()});
   assert.equal((await repo.findUserBySession(hash('valid'))).id,a.id);
   assert.equal(await repo.findUserBySession(hash('expired')),null);
   await repo.deleteSession(hash('valid'));assert.equal(await repo.findUserBySession(hash('valid')),null);
   await assert.rejects(repo.createSession({userId:'missing',tokenHash:hash('orphan'),expiresAt:future()}),{code:'23503'});
 });
 await t.test('nonce is single-use under concurrent requests',async()=>{
   await repo.createGoogleChallenge({nonceHash:hash('nonce'),expiresAt:future()});
   assert.equal((await Promise.all(Array.from({length:5},()=>repo.consumeGoogleChallenge(hash('nonce'))))).filter(Boolean).length,1);
   await repo.createGoogleChallenge({nonceHash:hash('old'),expiresAt:new Date(Date.now()-1000).toISOString()});
   assert.equal(await repo.consumeGoogleChallenge(hash('old')),false);
 });
 await t.test('conflicting import rolls back instead of changing account IDs',async()=>{
   await assert.rejects(importAuthData(pool,{users:[{id:'rollback-user',email:'rollback@example.test',createdAt:new Date().toISOString()},{id:'different-id',email:'a@example.test',createdAt:new Date().toISOString()}],sessions:[]}));
   assert.equal(await repo.findUserById('rollback-user'),null);
 });
 await t.test('import preserves IDs/sessions; rerun cannot resurrect logged-out tokens',async()=>{
   const data={users:[{id:'original-user-id',email:'import@example.test',googleSub:'import-sub',createdAt:new Date().toISOString()}],sessions:[{id:'original-session',userId:'original-user-id',tokenHash:hash('import-token'),expiresAt:future(),createdAt:new Date().toISOString()}]};
   assert.equal((await importAuthData(pool,data)).users,1);
   const otherPool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`});
   try{assert.equal((await new PostgresAuthRepository(otherPool).findUserBySession(hash('import-token'))).id,'original-user-id');}finally{await otherPool.end();}
   await repo.deleteSession(hash('import-token'));
   assert.equal((await importAuthData(pool,data)).alreadyImported,true);
   assert.equal(await repo.findUserBySession(hash('import-token')),null);
 });
 await t.test('existing Google login service and HTTP cookies work against PostgreSQL',async()=>{
   const service=new AuthService(repo,{verify:async()=>({email:'login@example.test',googleSub:'login-sub'})});
   const app=Fastify();app.decorateRequest('user',null);
   app.addHook('onRequest',async request=>{request.user=await service.authenticate(readSessionCookie(request));});
   await app.register(authRoutes,{service,secureCookies:false,googleClientId:'mock-client'});
   try{
     const nonce=(await app.inject({method:'POST',url:'/auth/google/nonce'})).json().nonce;
     const response=await app.inject({method:'POST',url:'/auth/google',payload:{credential:'mock',nonce}});
     assert.equal(response.statusCode,200);assert.match(response.headers['set-cookie'],/HttpOnly/);
     const cookie=response.headers['set-cookie'].split(';')[0];
     assert.equal((await app.inject({url:'/auth/me',headers:{cookie}})).json().user.email,'login@example.test');
     assert.equal((await app.inject({method:'POST',url:'/auth/google',payload:{credential:'mock',nonce}})).statusCode,401);
     await app.inject({method:'POST',url:'/auth/logout',headers:{cookie}});
     assert.equal((await app.inject({url:'/auth/me',headers:{cookie}})).json().user,null);
     assert.equal((await app.inject({method:'POST',url:'/auth/login',payload:{}})).statusCode,410);
   }finally{await app.close();}
 });
});
