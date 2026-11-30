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
import { LocalPlanRepository } from './infrastructure/local-plan-repository.js';

if (config.isProduction) throw new Error('Production startup is disabled until plans, readiness and interview storage are migrated and verified.');

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] }, bodyLimit: 64 * 1024 });
const repository = new MemorySessionRepository();
const readinessRepository = new LocalReadinessRepository(process.env.READINESS_STORE_PATH ?? './data/readiness-store.json');
if (!['json','postgres'].includes(config.authStorage)) throw new Error('AUTH_STORAGE must be json or postgres.');
const authPool = config.authStorage === 'postgres' ? createDatabasePool() : null;
if (authPool) {
  try { await authPool.query('SELECT id FROM users LIMIT 0'); await authPool.query('SELECT token_hash FROM auth_sessions LIMIT 0'); await authPool.query('SELECT nonce_hash FROM google_auth_challenges LIMIT 0'); }
  catch { await authPool.end(); throw new Error('Authentication database unavailable or not migrated. Run npm run db:migrate before starting the API.'); }
  app.addHook('onClose', async () => { await authPool.end(); });
}
const authRepository = authPool ? new PostgresAuthRepository(authPool) : new LocalAuthRepository(config.authStorePath);
const googleVerifier = config.googleClientId ? new GoogleIdTokenVerifier(config.googleClientId) : null;
const authService = new AuthService(authRepository, googleVerifier);
const interviewService = new InterviewService(repository);
const planService = new PlanService(new LocalPlanRepository(config.planStorePath));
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

app.setErrorHandler((error, request, reply) => {
  request.log.warn({ route: request.routeOptions?.url, statusCode: error.statusCode ?? 500 }, 'request failed');
  reply.code(error.statusCode ?? 500).send({ error: error.statusCode && error.statusCode < 500 ? error.message : 'The interview service could not complete that request.' });
});

await app.register(healthRoutes, { prefix: '/v1' });
await app.register(authRoutes, { prefix: '/v1', service: authService, secureCookies: config.isProduction, googleClientId: config.googleClientId });
await app.register(planRoutes, { prefix: '/v1', service: planService, requireAuth: async (request, reply) => {
  if (!request.user) return reply.code(401).send({ error: 'Sign in to view your interview allowance.' });
} });
await app.register(readinessRoutes, { prefix: '/v1', repository: readinessRepository, requireAuth: async (request, reply) => { if (!request.user) return reply.code(401).send({ error: 'Sign in to view your progress.' }); }, adminEmails: (process.env.ADMIN_EMAILS ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean) });
await app.register(interviewRoutes, { prefix: '/v1', service: interviewService, requireAuth: async (request, reply) => {
  if (!request.user) return reply.code(401).send({ error: 'Sign in to start your interview.' });
}, planService, readinessRepository });

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}
