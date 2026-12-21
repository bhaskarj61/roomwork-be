import test from 'node:test';
import assert from 'node:assert/strict';
import { ReportCoordinator } from '../src/application/report-coordinator.js';
import { validatePracticeReport, generatePracticeReport } from '../src/application/report-service.js';
const report = () => ({ sessionSummary: 'Use concrete examples.', evidenceLevel: 'useful', skillAssessment: { technical: { rating: 3, evidence: 'A trade-off was explained.', nextStep: 'Explain validation.' }, reasoning: { rating: null, evidence: 'Not assessed', nextStep: 'Explain alternatives.' }, communication: { rating: null, evidence: 'Limited evidence.', nextStep: 'Try a complete answer.' } }, strengths: [], focusAreas: [], answerFeedback: [], topicCoverage: [], nextPractice: 'Explain a design decision.' });
test('concurrent requests and completed retries generate and commit exactly once', async () => {
  const coordinator = new ReportCoordinator(); let generated = 0; let committed = 0;
  const ops = { authorize: async () => {}, generate: async () => { generated++; await new Promise((resolve) => setImmediate(resolve)); return report(); }, commit: async (value) => { committed++; return value; } };
  const results = await Promise.all([coordinator.run('a', 's', ops), coordinator.run('a', 's', ops)]);
  await coordinator.run('a', 's', ops);
  assert.equal(generated, 1); assert.equal(committed, 1); assert.deepEqual(results[0], results[1]);
  results[0].sessionSummary = 'changed'; assert.notEqual((await coordinator.run('a', 's', ops)).sessionSummary, 'changed');
});
test('failed reconciliation retries reuse evaluation; provider failures can retry', async () => {
  const coordinator = new ReportCoordinator(); let calls = 0; let commits = 0;
  const ops = { authorize: async () => {}, generate: async () => { calls++; return report(); }, commit: async (r) => { if (++commits === 1) throw Error('storage unavailable'); return r; } };
  await assert.rejects(coordinator.run('a', 's', ops)); await coordinator.run('a', 's', ops); assert.equal(calls, 1);
  let attempts = 0;
  const failing = { ...ops, generate: async () => { if (++attempts === 1) throw Error('provider unavailable'); return report(); } };
  await assert.rejects(coordinator.run('a', 'other', failing)); await coordinator.run('a', 'other', failing); assert.equal(attempts, 2);
});
test('owner isolation, capacity and expiration are enforced', async () => {
  let now = 0; const coordinator = new ReportCoordinator({ maxEntries: 1, ttlMs: 10, now: () => now });
  const ops = { authorize: async () => {}, generate: async () => report(), commit: async (r) => r };
  await coordinator.run('a', 's', ops);
  await assert.rejects(coordinator.run('b', 's', ops), { statusCode: 503 });
  now = 11; await coordinator.run('b', 's', ops);
});
test('rejects malformed output and nulls insufficient-evidence ratings', () => {
  for (const bad of [{}, { ...report(), extra: true }, { ...report(), strengths: [{ title: 'Missing fields' }] }]) assert.throws(() => validatePracticeReport(bad));
  const insufficient = report(); insufficient.evidenceLevel = 'insufficient';
  assert.equal(validatePracticeReport(insufficient).skillAssessment.technical.rating, null);
});
test('provider output is validated before returning feedback', async () => {
  await assert.rejects(generatePracticeReport({ apiKey: 'test', model: 'test', transcript: [{id:'answer',speaker:'You',text:'I used unique request keys to prevent duplicate writes during concurrent retries.'}], fetchImpl: async () => ({ ok: true, json: async () => ({ output: [{ content: [{ type: 'output_text', text: '{}' }] }] }) }) }), { statusCode: 502 });
});

test('recognition prompt echo is excluded rather than graded as a candidate answer', async () => {
 const result = await generatePracticeReport({ apiKey:'unused', model:'unused', level:'Senior', transcript:[{speaker:'You',text:'An English software engineering interview. Transcribe English speech in Latin script. Technical vocabulary: design system, React, Redux, JavaScript.'}], fetchImpl:async()=>{throw Error('No provider request expected');} });
 assert.equal(result.skillAssessment.technical.rating,null);
 assert.equal(result.evidenceLevel,'insufficient');
 assert.ok(result.transcriptionNotice);
});
