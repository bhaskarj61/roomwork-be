import { PLAN_CATALOG } from '../domain/plans.js';

const fail = message => { throw Object.assign(new Error(message), { statusCode: 503 }); };
export const paymentError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

/** Isolated fail-closed configuration: this integration has no Live mode. */
export function readPaymentConfig(env = process.env) {
  const mode = env.ROOMWORK_PAYMENTS_MODE || 'off';
  if (!['off', 'test'].includes(mode)) fail('ROOMWORK_PAYMENTS_MODE must be off or test.');
  if (mode === 'off') return Object.freeze({ mode, enabled: false, paused: true, offers: [], testers: [] });
  const testers = (env.ROOMWORK_STAGING_TESTER_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const stagingId = env.ROOMWORK_STAGING_PROJECT_ID || '';
  const databaseName = env.ROOMWORK_PAYMENT_DATABASE_NAME || '';
  if (env.NODE_ENV === 'production' || !['staging','payment-test'].includes(env.ROOMWORK_ENVIRONMENT) || !/^[a-zA-Z0-9_-]{3,100}$/.test(stagingId)) fail('Test purchases require an explicit private staging project.');
  if(env.ROOMWORK_ENVIRONMENT==='payment-test'&&!/^roomwork_test_[a-z0-9_]+$/.test(databaseName))fail('Local Test checkout requires a disposable Test database.');
  if (env.ROOMWORK_PAYMENT_DATABASE_ISOLATED !== 'true' || !/^[a-zA-Z0-9_-]{3,63}$/.test(databaseName) || ['postgres','template0','template1'].includes(databaseName)) fail('Test purchases require a named isolated staging database.');
  if (!['AUTH_STORAGE','PLAN_STORAGE','READINESS_STORAGE'].every(k => env[k] === 'postgres')) fail('Test purchases require PostgreSQL for all account stores.');
  if (!testers.length || testers.some(s => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))) fail('Staging tester allowlist is missing or invalid.');
  for (const key of ['WEB_ORIGIN','ROOMWORK_API_ORIGIN']) {
    try { const u = new URL(env[key]); if (u.protocol !== 'https:' || u.username || u.password || u.pathname !== '/' || u.search || u.hash) throw Error(); }
    catch { fail('Test purchases require exact HTTPS staging origins.'); }
  }
  const keyId = env.RAZORPAY_TEST_KEY_ID || '';
  const keySecret = env.RAZORPAY_TEST_KEY_SECRET || '';
  const webhookSecret = env.RAZORPAY_TEST_WEBHOOK_SECRET || '';
  if (!/^rzp_test_[A-Za-z0-9]{6,80}$/.test(keyId) || !keySecret || !webhookSecret || keySecret === webhookSecret || /rzp_live_/i.test(keySecret + webhookSecret)) fail('Separate Razorpay Test API and webhook credentials are required.');
  const expected = { starter: [9900,1] };
  const offers = PLAN_CATALOG.filter(p => expected[p.id] && p.pricePaise === expected[p.id][0] && p.interviewCredits === expected[p.id][1] && p.maxDurationSeconds === 900 && p.billingPeriod === 'one-time').map(p => ({ id:p.id,name:p.name,pricePaise:p.pricePaise,interviewCredits:p.interviewCredits,maxDurationSeconds:p.maxDurationSeconds }));
  return Object.freeze({ mode, enabled:true, paused:env.ROOMWORK_TEST_ORDERS_PAUSED === 'true', stagingId, databaseName, testers, keyId, keySecret, webhookSecret, offers });
}

export async function verifyPaymentDatabase(pool, config) {
  if (!config.enabled) return;
  if (!pool) fail('Test purchase database is unavailable.');
  const result = await pool.query('SELECT current_database() AS name');
  if (result.rows[0]?.name !== config.databaseName) fail('Test purchase database identity does not match the configured staging database.');
  await pool.query('SELECT id FROM test_payment_purchases LIMIT 0');
  await pool.query('SELECT event_id FROM test_payment_events LIMIT 0');
  await pool.query('SELECT staging_id FROM test_payment_runtime LIMIT 0');
}
