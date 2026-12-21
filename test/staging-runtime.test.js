import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Fastify from 'fastify';
import {readStagingRuntime,verifyStagingRuntime,restrictStagingGoogleVerifier,installPrivateStaging} from '../src/staging/runtime.js';
import {authRoutes} from '../src/routes/auth.js';

const env={NODE_ENV:'staging',ROOMWORK_ENVIRONMENT:'staging',ROOMWORK_STAGING_PROJECT_ID:'project-fixture',ROOMWORK_STAGING_ENVIRONMENT_ID:'environment-fixture',ROOMWORK_BUILD_ID:'fixture-build',GOOGLE_CLIENT_ID:'fixture-public-client',AUTH_STORAGE:'postgres',PLAN_STORAGE:'postgres',READINESS_STORAGE:'postgres',ROOMWORK_STAGING_SINGLE_INSTANCE:'true',ROOMWORK_STAGING_TESTER_EMAILS:'tester@example.test',WEB_ORIGIN:'https://stage.example.test',ROOMWORK_API_ORIGIN:'https://stage.example.test',ROOMWORK_PAYMENT_DATABASE_NAME:'roomwork_staging_test',ROOMWORK_PAYMENT_DATABASE_ISOLATED:'true'};
test('staging opt-in is fail-closed and cannot change production or experiment policy',()=>{
 assert.deepEqual(readStagingRuntime({}),{enabled:false});
 const stage=readStagingRuntime(env);assert.equal(stage.enabled,true);assert.equal(stage.origin,env.WEB_ORIGIN);
 for(const change of [{NODE_ENV:'production'},{NODE_ENV:'development'},{AUTH_STORAGE:'json'},{ROOMWORK_PHASE1A:'true'},{ROOMWORK_PHASE1B:'true'},{ROOMWORK_PHASE1C:'true'},{ROOMWORK_STAGING_SINGLE_INSTANCE:'false'},{WEB_ORIGIN:'http://stage.example.test'},{WEB_ORIGIN:'https://stage.example.test/path'},{ROOMWORK_API_ORIGIN:'https://other.example.test'},{ROOMWORK_STAGING_TESTER_EMAILS:''},{ROOMWORK_PAYMENT_DATABASE_NAME:'roomwork_local'},{ROOMWORK_PAYMENT_DATABASE_ISOLATED:'false'}])assert.throws(()=>readStagingRuntime({...env,...change}));
});
test('Google tester restriction checks verified identity before auth persistence',async()=>{
 let calls=0;const verifier={async verify(){calls++;return {email:'tester@example.test',googleSub:'fixture'};}};
 assert.equal(restrictStagingGoogleVerifier(verifier,{enabled:false}),verifier);
 assert.equal((await restrictStagingGoogleVerifier(verifier,readStagingRuntime(env)).verify('fixture','nonce')).email,'tester@example.test');
 await assert.rejects(()=>restrictStagingGoogleVerifier({async verify(){return {email:'outsider@example.test'};}},readStagingRuntime(env)).verify('fixture','nonce'),e=>e.statusCode===403);
 assert.equal(calls,1);
});
test('private pages, assets and APIs share existing auth; bootstrap and exact signed webhook remain narrow',async t=>{
 const root=await mkdtemp(join(tmpdir(),'roomwork-stage-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'assets'));
 await writeFile(join(root,'index.html'),'<!doctype html><script src="/assets/app.js"></script><h1>Actual compiled app</h1>');
 await writeFile(join(root,'checkout.html'),'<h1>Separate checkout</h1>');await writeFile(join(root,'assets/app.js'),'window.fixture=true;');await writeFile(join(root,'assets/pdf.mjs'),'export const worker=true;');await writeFile(join(root,'assets/font.ttf'),'font fixture');
 const stage=readStagingRuntime({...env,ROOMWORK_STAGING_WEB_ROOT:root});
 await verifyStagingRuntime({query:async()=>({rows:[{name:stage.databaseName}]})},stage);
 await assert.rejects(()=>verifyStagingRuntime({query:async()=>({rows:[{name:'roomwork_local'}]})},stage),/identity mismatch/);
 const app=Fastify();t.after(()=>app.close());app.decorateRequest('user',null);
 app.addHook('onRequest',async req=>{if(req.headers['x-fixture-user'])req.user={id:'fixture',email:req.headers['x-fixture-user']};});
 await installPrivateStaging(app,stage);
 await app.register(authRoutes,{prefix:'/v1',googleClientId:'fixture',secureCookies:true,service:{async createGoogleChallenge(){return'nonce';},async loginWithGoogle(){return {user:{id:'fixture',email:'tester@example.test'},token:'fixture-session'};},async logout(){}}});
 app.get('/v1/health',async()=>({status:'ok'}));app.get('/v1/plans/me',async()=>({fixture:true}));app.post('/v1/payments/webhook/test',async(_q,r)=>r.code(503).send({off:true}));
 const approved={'x-fixture-user':'tester@example.test'},outside={'x-fixture-user':'outsider@example.test'};
 for(const path of ['/','/history?report=fixture','/prepare','/checkout.html','/assets/app.js','/assets/font.ttf']){
  const anonymous=await app.inject(path);assert.equal(anonymous.statusCode,401);assert.match(anonymous.body,/Private staging/);assert.ok(!anonymous.body.includes('Actual compiled app'));
  assert.equal((await app.inject({url:path,headers:outside})).statusCode,403);
  const r=await app.inject({url:path,headers:approved});assert.equal(r.statusCode,200);assert.equal(r.headers['cache-control'],'private, no-store');assert.equal(r.headers['x-roomwork-build'],'fixture-build');
 }
 assert.match((await app.inject({url:'/assets/pdf.mjs',headers:approved})).headers['content-type'],/javascript/);
 assert.equal((await app.inject('/v1/plans/me')).statusCode,401);assert.equal((await app.inject({url:'/v1/plans/me',headers:outside})).statusCode,403);assert.equal((await app.inject({url:'/v1/plans/me',headers:approved})).statusCode,200);
 assert.equal((await app.inject('/v1/health')).statusCode,200);assert.equal((await app.inject('/v1/auth/google/config')).statusCode,200);assert.equal((await app.inject('/staging-login.js')).statusCode,200);
 assert.equal((await app.inject({method:'POST',url:'/v1/auth/google/nonce',payload:{}})).statusCode,403);
 const login=await app.inject({method:'POST',url:'/v1/auth/google',headers:{origin:stage.origin},payload:{credential:'fixture',nonce:'fixture'}});assert.equal(login.statusCode,200);assert.match(login.headers['set-cookie'],/HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/);
 assert.equal((await app.inject({method:'POST',url:'/v1/payments/webhook/test',payload:{}})).statusCode,503);
 assert.equal((await app.inject({method:'POST',url:'/v1/payments/webhook/other',payload:{}})).statusCode,403);
 assert.equal((await app.inject({url:'/v1/not-real',headers:approved})).statusCode,404);
 for(const path of ['/assets/%2e%2e/%2e%2e/server.js','/.env','/src/server.js'])assert.equal((await app.inject({url:path,headers:approved})).statusCode,404);
});
