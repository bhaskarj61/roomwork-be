import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {installProductionSite} from '../src/production/site.js';

const aliases=['www.interviewkite.com','interviewkite.in','www.interviewkite.in'];
async function server(t){
 const app=Fastify();t.after(()=>app.close());app.decorateRequest('user',null);
 app.addHook('onRequest',async request=>{if(request.headers['x-fixture-user'])request.user={email:request.headers['x-fixture-user']};});
 await installProductionSite(app,{origin:'https://interviewkite.com',webRoot:'/tmp/not-a-site',testers:['founder@example.test'],publicAccess:false,buildId:'health-host-fixture',renderHost:'ik.onrender.com'});
 app.get('/v1/health',()=>({status:'ok',buildId:'health-host-fixture'}));
 app.get('/v1/private-probe',()=>({ok:true}));
 return app;
}
test('Render GET/HEAD health probes on exact approved aliases match canonical health without redirects',async t=>{
 const app=await server(t),canonical=await app.inject({url:'/v1/health',headers:{host:'interviewkite.com'}});
 for(const host of [...aliases,'INTERVIEWKITE.IN','ik.onrender.com'])for(const method of ['GET','HEAD']){
  const r=await app.inject({method,url:'/v1/health',headers:{host}});assert.equal(r.statusCode,200,`${method} ${host}`);assert.equal(r.headers.location,undefined);assert.equal(r.headers['x-roomwork-build'],'health-host-fixture');assert.equal(r.headers['cache-control'],'private, no-store');
  if(method==='GET')assert.deepEqual(r.json(),canonical.json());else assert.equal(r.body,'');
 }
});
test('health exception cannot admit unknown hosts, alias API calls, mutations or sensitive query redirects',async t=>{
 const app=await server(t);
 for(const host of ['evil.example','interviewkite.in.evil.example','interviewkite.in:444'])assert.equal((await app.inject({url:'/v1/health',headers:{host}})).statusCode,421);
 for(const host of aliases){
  for(const url of ['/v1/private-probe','/v1/auth/me','/v1/payments/config','/v1/health/','/v1/health?token=private','/v1/health?probe=1','/checkout.html','/?code=private'])assert.equal((await app.inject({url,headers:{host}})).statusCode,400,`${host} ${url}`);
  for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])assert.equal((await app.inject({method,url:'/v1/health',headers:{host}})).statusCode,400,`${method} ${host}`);
  const r=await app.inject({url:'/privacy?source=link',headers:{host}});assert.equal(r.statusCode,308);assert.equal(r.headers.location,'https://interviewkite.com/privacy?source=link');
 }
 assert.equal((await app.inject({url:'/prepare',headers:{host:'ik.onrender.com'}})).statusCode,421);
});
test('canonical private API remains signed-in founder only and cross-origin mutations remain denied',async t=>{
 const app=await server(t);
 assert.equal((await app.inject({url:'/v1/private-probe',headers:{host:'interviewkite.com'}})).statusCode,401);
 assert.equal((await app.inject({url:'/v1/private-probe',headers:{host:'interviewkite.com','x-fixture-user':'outsider@example.test'}})).statusCode,403);
 assert.equal((await app.inject({url:'/v1/private-probe',headers:{host:'interviewkite.com','x-fixture-user':'founder@example.test'}})).statusCode,200);
 assert.equal((await app.inject({method:'POST',url:'/v1/private-probe',headers:{host:'interviewkite.com',origin:'https://evil.example','x-fixture-user':'founder@example.test'}})).statusCode,403);
});

test('production serves compiled PDF module worker as JavaScript, without exposing other files',async t=>{
 const root=await mkdtemp(join(tmpdir(),'interviewkite-worker-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'assets'));await writeFile(join(root,'assets','pdf.worker.mjs'),'export const worker = true;');await writeFile(join(root,'secret.mjs'),'private');
 const app=Fastify();t.after(()=>app.close());await installProductionSite(app,{origin:'https://interviewkite.com',webRoot:root,publicAccess:false,testers:[],buildId:'worker-fixture',renderHost:'ik.onrender.com'});
 const good=await app.inject({url:'/assets/pdf.worker.mjs',headers:{host:'interviewkite.com'}});assert.equal(good.statusCode,200);assert.match(good.headers['content-type'],/^text\/javascript/);assert.equal(good.body,'export const worker = true;');
 assert.equal((await app.inject({url:'/secret.mjs',headers:{host:'interviewkite.com'}})).statusCode,404);assert.equal((await app.inject({url:'/assets/pdf.worker.mjs',headers:{host:'evil.example'}})).statusCode,421);assert.equal((await app.inject({url:'/v1/private',headers:{host:'interviewkite.com'}})).statusCode,401);
});
