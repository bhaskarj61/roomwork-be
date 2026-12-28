import {GrowthStore} from './store.js';
import {createHash,randomBytes} from 'node:crypto';import {validateBatch,uuid,invalid,range,validateCosts,validateAdStats} from './schema.js';import {aggregateGrowth} from './summary.js';
export async function growthRoutes(app,{pool,store=new GrowthStore(pool),origin,adminEmails=[],service=''}){
 const salt=randomBytes(32),rates=new Map();
 const optional=async(req,reply)=>{reply.header('Cache-Control','private, no-store');if(req.headers.origin!==origin||Object.keys(req.query||{}).length)return reply.code(403).send({error:'Request origin is not allowed.'});if(/bot|crawler|spider|preview|facebookexternalhit|slackbot|linkedinbot|whatsapp/i.test(req.headers['user-agent']||'')||/prefetch|preview/i.test(req.headers['sec-purpose']||req.headers.purpose||''))return reply.code(204).send();const key=createHash('sha256').update(salt).update(req.ip).digest('hex'),now=Date.now();if(rates.size>2000)rates.clear();const v=rates.get(key);if(v&&now-v.at<60000){if(++v.n>60)return reply.code(429).send({error:'Please wait.'});}else rates.set(key,{n:1,at:now});};
 const guarded=async(req,reply)=>{reply.header('Cache-Control','private, no-store');if(!req.user)return reply.code(401).send({error:'Sign in to continue.'});if(!adminEmails.includes(req.user.email?.toLowerCase()))return reply.code(403).send({error:'Administrator access required.'});};
 const identity=b=>{if(!b||Object.keys(b).some(k=>!['browser','visit'].includes(k))||!uuid(b.browser)||!uuid(b.visit))throw invalid();return b;};
 app.post('/growth/events',{bodyLimit:8192,preHandler:optional},req=>store.ingest(validateBatch(req.body)));
 app.post('/growth/withdraw',{bodyLimit:256,preHandler:optional},req=>{if(!req.body||Object.keys(req.body).length!==1||!uuid(req.body.browser))throw invalid();return store.withdraw(req.body.browser);});
 app.post('/growth/link',{bodyLimit:256,preHandler:optional},(req,reply)=>{if(!req.user)return reply.code(401).send({error:'Sign in to continue.'});return store.link(identity(req.body),req);});
 app.get('/admin/growth',{preHandler:guarded},async req=>{const r=range(req.query);return aggregateGrowth(await store.read(r,adminEmails,service),r);});
 app.post('/admin/growth/ads',{bodyLimit:512,preHandler:[guarded,async(req,reply)=>{if(req.headers.origin!==origin||Object.keys(req.query||{}).length)return reply.code(403).send({error:'Request origin is not allowed.'});}]},req=>store.adStats(validateAdStats(req.body)));
 app.post('/admin/growth/costs',{bodyLimit:512,preHandler:guarded},req=>store.costs(validateCosts(req.body)));
}
