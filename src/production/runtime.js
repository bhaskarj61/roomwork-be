import {installProductionSite} from './site.js';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {restrictStagingGoogleVerifier} from '../staging/runtime.js';

const reject=message=>{throw new Error('Production beta blocked: '+message);};
/** Separate opt-in identity. Never infer production readiness from a staging flag. */
export function readProductionRuntime(env=process.env){
 if(env.NODE_ENV!=='production')return Object.freeze({enabled:false});
 if(env.ROOMWORK_ENVIRONMENT!=='production'||env.ROOMWORK_PRODUCTION_BETA!=='true')reject('explicit verified production identity is required.');
 for(const key of ['ROOMWORK_PRODUCTION_PROJECT_ID','ROOMWORK_PRODUCTION_ENVIRONMENT_ID','ROOMWORK_PRODUCTION_SERVICE_ID','ROOMWORK_BUILD_ID','GOOGLE_CLIENT_ID'])if(!env[key]||/staging|demo|test/i.test(env[key]))reject(key+' must identify the approved production target.');
 if(['ROOMWORK_PHASE1A','ROOMWORK_PHASE1B','ROOMWORK_PHASE1C','ROOMWORK_ALEX_QUESTION_COPY_V2'].some(k=>env[k]==='true'))reject('experiments must remain off.');
 if(['AUTH_STORAGE','PLAN_STORAGE','READINESS_STORAGE'].some(k=>env[k]!=='postgres'))reject('all account stores must use PostgreSQL.');
 if(!['off','live'].includes(env.ROOMWORK_PAYMENTS_MODE)||env.ROOMWORK_PRODUCTION_SINGLE_INSTANCE!=='true')reject('checkout must be off and a single instance confirmed.');
 if(env.OPENAI_REALTIME_MODEL!=='gpt-realtime-2.1-mini'||env.OPENAI_REALTIME_VOICE!=='cedar')reject('the approved native model and voice must be pinned.');
 if(env.OPENAI_REPORT_MODEL&&env.OPENAI_REPORT_MODEL!=='gpt-4.1-mini')reject('the report model must remain unchanged.');
 let origin;try{const u=new URL(env.WEB_ORIGIN);if(u.protocol!=='https:'||u.origin!==env.WEB_ORIGIN||/localhost|staging|example|\.test$/i.test(u.hostname))throw Error();origin=u.origin;}catch{reject('one exact production HTTPS origin is required.');}
 if(env.ROOMWORK_API_ORIGIN!==origin||env.ROOMWORK_GOOGLE_APPROVED_ORIGIN!==origin)reject('API and approved Google origin must match the production web origin.');
 if(origin!=='https://interviewkite.com')reject('the canonical InterviewKite origin is required.');
 if(!/^roomwork_production[a-z0-9_]*$/.test(env.ROOMWORK_PRODUCTION_DATABASE_NAME||'')||/staging|test|demo/i.test(env.ROOMWORK_PRODUCTION_DATABASE_NAME)||env.ROOMWORK_PRODUCTION_DATABASE_ISOLATED!=='true')reject('a distinct production database is required.');
 const testers=[...new Set((env.ROOMWORK_PRODUCTION_TESTER_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
 if((!testers.length&&env.ROOMWORK_PUBLIC_INTERVIEWS_APPROVED!=='true')||testers.length>12||testers.some(x=>!/^\S+@\S+\.\S+$/.test(x)))reject('a fixed cohort of 1–12 named testers is required until public access is approved.');
 return Object.freeze({enabled:true,origin,testers:Object.freeze(testers),databaseName:env.ROOMWORK_PRODUCTION_DATABASE_NAME,buildId:env.ROOMWORK_BUILD_ID,webRoot:resolve(env.ROOMWORK_PRODUCTION_WEB_ROOT||'production-web'),startsApproved:env.ROOMWORK_PRODUCTION_STARTS_APPROVED==='true',publicAccess:env.ROOMWORK_PUBLIC_INTERVIEWS_APPROVED==='true',renderHost:env.ROOMWORK_PRODUCTION_RENDER_HOST||''});
}
export async function verifyProductionRuntime(pool,beta){
 if(!beta.enabled)return;
 if(!pool)reject('no PostgreSQL pool.');
 if((await pool.query('SELECT current_database() AS name')).rows[0]?.name!==beta.databaseName)reject('database identity mismatch.');
 for(const dir of [new URL('../../migrations/',import.meta.url),new URL('../../production-migrations/',import.meta.url)])for(const name of (await readdir(dir)).filter(n=>n.endsWith('.sql'))){
  const checksum=createHash('sha256').update(await readFile(new URL(name,dir))).digest('hex');
  if((await pool.query('SELECT checksum FROM schema_migrations WHERE name=$1',[name])).rows[0]?.checksum!==checksum)reject('missing or mismatched migration '+name);
 }
 await pool.query('SELECT session_id,owner_id FROM production_interview_lifecycle LIMIT 0');
 if(!(await pool.query('SELECT singleton FROM production_beta_control WHERE singleton=true')).rowCount)reject('the durable start/stop control is missing.');
 const manifest=JSON.parse(await readFile(resolve(beta.webRoot,'roomwork-build.json'),'utf8'));
 if(manifest.environment!=='production'||manifest.buildId!==beta.buildId||manifest.apiBase!=='/v1'||manifest.betaSaveRequired!==true)reject('the normal paired production frontend manifest is not verified.');
 const html=await readFile(resolve(beta.webRoot,'index.html'),'utf8');
 if(!html.includes('/assets/')||html.includes('/src/')||html.includes('Offline test controls'))reject('a normal compiled frontend is required.');
}
export const restrictProductionGoogleVerifier=(verifier,beta)=>beta.publicAccess?verifier:restrictStagingGoogleVerifier(verifier,beta);
/** Reuse only the existing private static-file/auth gate, not staging configuration. */
export async function installPrivateProduction(app,beta){
 if(!beta.enabled)return;
 await installProductionSite(app,beta);
 app.addHook('onSend',async(req,reply,payload)=>{
  reply.header('X-Roomwork-Environment','production');
  if(req.method==='GET'&&req.url.split('?')[0]==='/v1/health'&&reply.statusCode===200)return JSON.stringify({...JSON.parse(payload),mode:'production-beta',buildId:beta.buildId});
  return payload;
 });
}
