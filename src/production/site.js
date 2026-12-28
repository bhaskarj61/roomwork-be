import {readFile} from 'node:fs/promises';import {resolve,extname,sep} from 'node:path';
const pages=new Set(['/','/index.html','/prepare','/interview','/report','/progress','/history','/feedback','/settings','/admin','/checkout.html','/privacy','/terms','/refunds','/delivery','/contact']);
const publicFiles={'/':'index.html','/frontend-mock-interview':'public-pages/frontend-mock-interview.html','/react-interview-practice':'public-pages/react-interview-practice.html','/backend-mock-interview':'public-pages/backend-mock-interview.html','/full-stack-mock-interview':'public-pages/full-stack-mock-interview.html','/javascript-interview-questions':'public-pages/javascript-interview-questions.html',...Object.fromEntries(['privacy','terms','refunds','delivery','contact'].map(p=>['/'+p,'public-pages/'+p+'.html'])),'/robots.txt':'robots.txt','/sitemap.xml':'sitemap.xml'};
const optionalAPI=new Set(['POST /v1/growth/events','POST /v1/growth/withdraw']);
const types={'.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.ico':'image/x-icon'};
const auth=new Set(['GET /v1/auth/google/config','POST /v1/auth/google/nonce','POST /v1/auth/google','GET /v1/auth/me','POST /v1/auth/logout']);
const publicAPI=new Set(['GET /v1/health','HEAD /v1/health','GET /v1/plans','GET /v1/payments/config']);
const aliases=new Set(['www.interviewkite.com','interviewkite.in','www.interviewkite.in']);
export async function installProductionSite(app,site){
 app.addHook('onRequest',async(req,reply)=>{
  const u=new URL(req.url,site.origin),path=u.pathname,host=req.headers.host?.toLowerCase();
  reply.header('X-Roomwork-Build',site.buildId).header('Cache-Control','private, no-store').header('X-Content-Type-Options','nosniff').header('Referrer-Policy','same-origin');
  if(host!==new URL(site.origin).host){
   if(host===site.renderHost&&path==='/v1/health'&&['GET','HEAD'].includes(req.method))return;
   // Render may probe an existing custom domain. Permit only the exact, public
   // health URL; alias API traffic and query-bearing requests stay rejected.
   if(aliases.has(host)&&u.pathname==='/v1/health'&&!u.search&&['GET','HEAD'].includes(req.method))return;
   if(!aliases.has(host))return reply.code(421).send({error:'Unrecognized host.'});
   if(!['GET','HEAD'].includes(req.method)||path.startsWith('/v1/')||path==='/checkout.html'||[...u.searchParams.keys()].some(k=>/code|token|secret|signature|payment|order|state/i.test(k)))return reply.code(400).send({error:'Use the canonical site directly.'});
   return reply.code(308).header('Location',site.origin+u.pathname+u.search).send();
  }
  const webhook=req.method==='POST'&&path==='/v1/payments/webhook/live';
  if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&!webhook&&req.headers.origin!==site.origin)return reply.code(403).send({error:'Request origin is not allowed.'});
  if(path==='/v1/payments/webhook/test')return reply.code(404).send({error:'Not found.'});
  if(!publicFiles[path]&&!path.startsWith('/assets/'))reply.header('X-Robots-Tag','noindex, nofollow');
  if(optionalAPI.has(req.method+' '+path)){if(u.search)return reply.code(400).send({error:'Invalid analytics path.'});return;}
  if(auth.has(req.method+' '+path)||publicAPI.has(req.method+' '+path)||webhook)return;
  if(path.startsWith('/v1/')){
   if(!req.user)return reply.code(401).send({error:'Sign in to continue.'});
   if(!site.publicAccess&&!site.testers.includes(req.user.email?.toLowerCase()))return reply.code(403).send({error:'Interviews are currently available to approved accounts only.'});
  }
 });
 app.get('/*',async(req,reply)=>{
  let path;try{path=decodeURIComponent(req.url.split('?')[0]);}catch{return reply.code(400).send({error:'Invalid path.'});}
  if(path.startsWith('/v1/')||path.includes('\0'))return reply.code(404).send({error:'Not found.'});
  const asset=path.startsWith('/assets/')||path==='/favicon.svg';
  const file=resolve(site.webRoot,publicFiles[path]||(pages.has(path)?(path==='/checkout.html'?'checkout.html':'index.html'):'.'+path));
  if(!file.startsWith(site.webRoot+sep)||!types[extname(file)]||!pages.has(path)&&!publicFiles[path]&&!asset)return reply.code(404).send({error:'Not found.'});
  try{let body=await readFile(file);if(!publicFiles[path]&&pages.has(path)){body=Buffer.from(body.toString().replace(/<title>[\s\S]*?<\/title>/,'<title>InterviewKite workspace</title><meta name="robots" content="noindex, nofollow">').replace(/<link rel="canonical"[^>]*>/g,'').replace(/<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g,''));}if(publicFiles[path])reply.header('Cache-Control','public, max-age=0, must-revalidate');return reply.type(types[extname(file)]).send(body);}catch{return reply.code(404).send({error:'Not found.'});}
 });
}
