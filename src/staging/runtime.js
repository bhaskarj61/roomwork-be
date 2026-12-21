import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const reject=message=>{throw new Error(message);};
export function readStagingRuntime(env=process.env){
 if(env.ROOMWORK_ENVIRONMENT!=='staging')return Object.freeze({enabled:false});
 if(env.NODE_ENV!=='staging')reject('Private staging requires NODE_ENV=staging; production startup remains disabled.');
 for(const key of ['ROOMWORK_STAGING_PROJECT_ID','ROOMWORK_STAGING_ENVIRONMENT_ID','ROOMWORK_BUILD_ID','GOOGLE_CLIENT_ID'])if(!env[key])reject(key+' is required for private staging.');
 if(!['AUTH_STORAGE','PLAN_STORAGE','READINESS_STORAGE'].every(k=>env[k]==='postgres'))reject('Private staging requires PostgreSQL account stores.');
 if(['ROOMWORK_PHASE1A','ROOMWORK_PHASE1B','ROOMWORK_PHASE1C'].some(k=>env[k]==='true'))reject('Experimental interviews must remain disabled.');
 if(env.ROOMWORK_STAGING_SINGLE_INSTANCE!=='true')reject('Private staging requires one always-running API instance.');
 const testers=(env.ROOMWORK_STAGING_TESTER_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!testers.length||testers.some(x=>!/^\S+@\S+\.\S+$/.test(x)))reject('Private staging requires designated tester emails.');
 let origin;try{const u=new URL(env.WEB_ORIGIN);if(u.protocol!=='https:'||u.origin!==env.WEB_ORIGIN||u.username||u.password)throw Error();origin=u.origin;}catch{reject('Private staging requires one exact HTTPS origin.');}
 if(env.ROOMWORK_API_ORIGIN!==origin)reject('The combined staging host requires identical web and API origins.');
 if(!/^roomwork_staging[a-z0-9_]*$/.test(env.ROOMWORK_PAYMENT_DATABASE_NAME||'')||env.ROOMWORK_PAYMENT_DATABASE_ISOLATED!=='true')reject('Private staging requires a dedicated roomwork_staging database.');
 return Object.freeze({enabled:true,origin,testers:Object.freeze(testers),databaseName:env.ROOMWORK_PAYMENT_DATABASE_NAME,buildId:env.ROOMWORK_BUILD_ID,webRoot:resolve(env.ROOMWORK_STAGING_WEB_ROOT||'staging-web')});
}
export async function verifyStagingRuntime(pool,stage){
 if(!stage.enabled)return;
 const result=await pool.query('SELECT current_database() AS name');
 if(result.rows[0]?.name!==stage.databaseName)reject('Private staging database identity mismatch.');
 const html=await readFile(resolve(stage.webRoot,'index.html'),'utf8');
 if(!html.includes('/assets/')||html.includes('/src/main.jsx')||html.includes('Offline test controls'))reject('Private staging requires the normal compiled React application.');
 await stat(resolve(stage.webRoot,'checkout.html'));
}
export function restrictStagingGoogleVerifier(verifier,stage){
 if(!stage.enabled)return verifier;
 return {async verify(credential,nonce){const identity=await verifier.verify(credential,nonce);if(!stage.testers.includes(identity.email.toLowerCase()))throw Object.assign(new Error('This Google account is not approved for Roomwork private staging.'),{statusCode:403});return identity;}};
}
const publicRoutes=new Set(['GET /v1/health','HEAD /v1/health','GET /v1/auth/google/config','POST /v1/auth/google/nonce','POST /v1/auth/google','GET /v1/auth/me','POST /v1/auth/logout','POST /v1/payments/webhook/test','GET /staging-login.js','HEAD /staging-login.js']);
const pages=new Set(['/','/index.html','/prepare','/interview','/report','/progress','/history','/feedback','/settings','/admin','/checkout.html']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ico':'image/x-icon','.pdf':'application/pdf','.txt':'text/plain; charset=utf-8'};
/** Installed after existing authentication; no new provider/DB work on interview requests. */
export async function installPrivateStaging(app,stage){
 if(!stage.enabled)return;
 const [loginHTML,loginJS]=await Promise.all([readFile(new URL('./login.html',import.meta.url),'utf8'),readFile(new URL('./login.js',import.meta.url),'utf8')]);
 app.addHook('onRequest',async(req,reply)=>{
  const path=req.url.split('?')[0];reply.header('X-Roomwork-Build',stage.buildId).header('X-Robots-Tag','noindex, nofollow, noarchive').header('Cache-Control','private, no-store').header('X-Content-Type-Options','nosniff');
  const webhook=req.method==='POST'&&path==='/v1/payments/webhook/test';
  if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&!webhook&&req.headers.origin!==stage.origin)return reply.code(403).send({error:'Request origin is not allowed.'});
  if(publicRoutes.has(req.method+' '+path))return;
  if(req.user&&stage.testers.includes(String(req.user.email).toLowerCase()))return;
  if(path.startsWith('/v1/')||!['GET','HEAD'].includes(req.method))return reply.code(req.user?403:401).send({error:'Approved staging sign-in is required.'});
  return reply.code(req.user?403:401).type('text/html; charset=utf-8').send(loginHTML);
 });
 app.get('/staging-login.js',async(_req,reply)=>reply.type('text/javascript; charset=utf-8').send(loginJS));
 app.get('/*',async(req,reply)=>{
  let path;try{path=decodeURIComponent(req.url.split('?')[0]);}catch{return reply.code(400).send({error:'Invalid path.'});}
  if(path.startsWith('/v1/')||path.includes('\0'))return reply.code(404).send({error:'Not found.'});
  const file=resolve(stage.webRoot,pages.has(path)?(path==='/checkout.html'?'checkout.html':'index.html'):'.'+path);
  if(!file.startsWith(stage.webRoot+sep)||!types[extname(file)]||!pages.has(path)&&!path.startsWith('/assets/'))return reply.code(404).send({error:'Not found.'});
  try{return reply.type(types[extname(file)]).send(await readFile(file));}catch{return reply.code(404).send({error:'Not found.'});}
 });
}
