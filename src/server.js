import {installReliability} from './reliability/store.js';
import {GrowthStore} from './growth/store.js';
import {growthRoutes} from './growth/routes.js';
import {installAiProtection} from './ai-protection/plugin.js';
import {productFeedbackContext} from './application/product-feedback-context.js';
import {readLivePaymentConfig,verifyLivePaymentDatabase} from './payments/live-config.js';
import {LivePaymentService} from './payments/live-service.js';
import {RazorpayLiveProvider} from './payments/live-provider.js';
import {PostgresLivePaymentRepository} from './payments/live-repository.js';
import {installPaidSavingGuard} from './payments/paid-access.js';
import { PostgresReadinessRepository } from './infrastructure/postgres-readiness-repository.js';
import { LocalReadinessRepository } from './infrastructure/local-readiness-repository.js';
import { readinessRoutes } from './routes/readiness.js';
import Fastify from 'fastify';
import { config } from './config.js';
import { MemorySessionRepository } from './infrastructure/memory-session-repository.js';
import {createDatabasePool} from './infrastructure/database/pool.js';
import {PostgresAuthRepository} from './infrastructure/postgres-auth-repository.js';
import { LocalAuthRepository } from './infrastructure/local-auth-repository.js';
import { GoogleIdTokenVerifier } from './infrastructure/google-id-token-verifier.js';
import { AuthService } from './application/auth-service.js';
import { InterviewService } from './application/interview-service.js';
import { PlanService } from './application/plan-service.js';
import { healthRoutes } from './routes/health.js';
import { interviewRoutes } from './routes/interviews.js';
import { authRoutes } from './routes/auth.js';
import { planRoutes } from './routes/plans.js';
import { PostgresPlanRepository } from './infrastructure/postgres-plan-repository.js';
import { LocalPlanRepository } from './infrastructure/local-plan-repository.js';
import {readPaymentConfig,verifyPaymentDatabase} from './payments/config.js';
import {PostgresPaymentRepository} from './payments/repository.js';
import {RazorpayTestProvider} from './payments/provider.js';
import {TestPaymentService} from './payments/service.js';
import {testPaymentRoutes} from './payments/routes.js';
import {readStagingRuntime,verifyStagingRuntime,restrictStagingGoogleVerifier,installPrivateStaging} from './staging/runtime.js';
import {readProductionRuntime,verifyProductionRuntime,restrictProductionGoogleVerifier,installPrivateProduction} from './production/runtime.js';
import {installProductionLifecycle} from './production/lifecycle.js';

// An ordinary NODE_ENV=production still fails closed. The separate beta path
// proves identity, migrations, private access and durable lifecycle first.
const production=readProductionRuntime();
const staging=readStagingRuntime();

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] }, trustProxy: (process.env.ROOMWORK_TRUSTED_PROXY_CIDRS||'').split(',').map(s=>s.trim()).filter(Boolean), bodyLimit: 64 * 1024 });
const repository = new MemorySessionRepository();

if (!['json','postgres'].includes(config.authStorage)) throw new Error('AUTH_STORAGE must be json or postgres.');
const authPool = config.authStorage === 'postgres' ? createDatabasePool() : null;
if (authPool) {
  try { await authPool.query('SELECT id FROM users LIMIT 0'); await authPool.query('SELECT token_hash FROM auth_sessions LIMIT 0'); await authPool.query('SELECT nonce_hash FROM google_auth_challenges LIMIT 0'); }
  catch { await authPool.end(); throw new Error('Authentication database unavailable or not migrated. Run npm run db:migrate before starting the API.'); }
  app.addHook('onClose', async () => { await authPool.end(); });
}
if (!['json','postgres'].includes(config.readinessStorage)) throw new Error('READINESS_STORAGE must be json or postgres.');
if (config.readinessStorage === 'postgres' && !authPool) throw new Error('PostgreSQL preparation requires AUTH_STORAGE=postgres.');
if (config.readinessStorage === 'postgres') await authPool.query('SELECT user_id FROM preparation_accounts LIMIT 0');
const readinessRepository = config.readinessStorage === 'postgres' ? new PostgresReadinessRepository(authPool) : new LocalReadinessRepository(process.env.READINESS_STORE_PATH ?? './data/readiness-store.json');
const authRepository = authPool ? new PostgresAuthRepository(authPool) : new LocalAuthRepository(config.authStorePath);
const googleVerifier = config.googleClientId ? restrictProductionGoogleVerifier(restrictStagingGoogleVerifier(new GoogleIdTokenVerifier(config.googleClientId),staging),production) : null;
const authService = new AuthService(authRepository, googleVerifier);
const interviewService = new InterviewService(repository);
if (!['json', 'postgres'].includes(config.planStorage)) throw new Error('PLAN_STORAGE must be json or postgres.');
if (config.planStorage === 'postgres' && !authPool) throw new Error('PostgreSQL credits require AUTH_STORAGE=postgres.');
if (config.planStorage === 'postgres') await authPool.query('SELECT user_id FROM credit_accounts LIMIT 0');
const planService = new PlanService(config.planStorage === 'postgres' ? new PostgresPlanRepository(authPool) : new LocalPlanRepository(config.planStorePath));
// Default off. No provider, database or payment logic on interview routes.
const liveConfig=readLivePaymentConfig();
const paymentConfig=readPaymentConfig(liveConfig.enabled?{...process.env,ROOMWORK_PAYMENTS_MODE:'off'}:process.env);
await verifyPaymentDatabase(authPool,paymentConfig);
await verifyLivePaymentDatabase(authPool,liveConfig);
const paymentService=liveConfig.enabled?new LivePaymentService(liveConfig,new PostgresLivePaymentRepository(authPool,liveConfig.stagingId),new RazorpayLiveProvider(liveConfig)):new TestPaymentService(paymentConfig,
  paymentConfig.enabled?new PostgresPaymentRepository(authPool,paymentConfig.stagingId):null,
  paymentConfig.enabled?new RazorpayTestProvider(paymentConfig):null);
app.decorateRequest('user', null);

app.addHook('onRequest', async (request, reply) => {
  const origin = request.headers.origin;
  if (origin === config.webOrigin) {
    reply.header('Access-Control-Allow-Origin', origin);
    reply.header('Vary', 'Origin');
    reply.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type');
    reply.header('Access-Control-Allow-Credentials', 'true');
  }
  if (request.method === 'OPTIONS') return reply.code(204).send();
  if (origin && origin !== config.webOrigin && ['POST', 'DELETE', 'PUT', 'PATCH'].includes(request.method)) {
    return reply.code(403).send({ error: 'Request origin is not allowed.' });
  }
  const cookie = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('roomwork_session='));
  request.user = await authService.authenticate(cookie?.slice('roomwork_session='.length) ?? '');
});

await verifyStagingRuntime(authPool,staging);
await installPrivateStaging(app,staging);
await verifyProductionRuntime(authPool,production);
await installPrivateProduction(app,production);
const aiProtection=await installAiProtection(app,{pool:authPool,beta:production,planService,paymentService,sessions:repository});
const productionLifecycle=await installProductionLifecycle(app,{pool:authPool,plans:planService.repository,ready:readinessRepository,sessions:repository,planService,beta:production,aiProtection});

await installPaidSavingGuard(app,{plans:planService,sessions:repository});

app.setErrorHandler((error, request, reply) => {
  request.log.warn({ route: request.routeOptions?.url, statusCode: error.statusCode ?? 500 }, 'request failed');
  reply.code(error.statusCode ?? 500).send({ ...(error.code?.startsWith('AI_')?{code:error.code}:{}), error: error.statusCode && error.statusCode < 500 ? error.message : 'The interview service could not complete that request.' });
});

await installReliability(app,{pool:authPool,origin:config.webOrigin});
const growthStore=new GrowthStore(authPool);
app.addHook('onResponse',(req,reply,done)=>{if(req.method==='DELETE'&&req.url==='/v1/readiness'&&reply.statusCode<300&&req.user)growthStore.unlink(req.user.id).catch(()=>{});done();});
await app.register(growthRoutes,{prefix:'/v1',store:growthStore,pool:authPool,origin:config.webOrigin,adminEmails:(process.env.ADMIN_EMAILS??'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean),service:production.enabled?process.env.ROOMWORK_PRODUCTION_SERVICE_ID:liveConfig.stagingId});

await app.register(healthRoutes, { prefix: '/v1' });
await app.register(testPaymentRoutes,{prefix:'/v1',service:paymentService,webOrigin:config.webOrigin,mode:liveConfig.enabled?'live':'test'});
await app.register(authRoutes, { prefix: '/v1', service: authService, secureCookies: config.isProduction||staging.enabled, googleClientId: config.googleClientId });
await app.register(planRoutes, { prefix: '/v1', service: planService, requireAuth: async (request, reply) => {
  if (!request.user) return reply.code(401).send({ error: 'Sign in to view your interview allowance.' });
} });
await app.register(readinessRoutes, { prefix: '/v1', repository: readinessRepository, feedbackContext:productFeedbackContext({sessions:repository,ready:readinessRepository,plans:planService,payments:paymentService,pool:authPool}), release:production.enabled?production.buildId:'local', requireAuth: async (request, reply) => { if (!request.user) return reply.code(401).send({ error: 'Sign in to view your progress.' }); }, adminEmails: (process.env.ADMIN_EMAILS ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean) });
await app.register(interviewRoutes, { prefix: '/v1', service: interviewService, requireAuth: async (request, reply) => {
  if (!request.user) return reply.code(401).send({ error: 'Sign in to start your interview.' });
}, planService, readinessRepository, aiProtection, interviewAvailability: productionLifecycle ? async()=>({startsPaused:!await productionLifecycle.startsOpen()}) : undefined });

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}
