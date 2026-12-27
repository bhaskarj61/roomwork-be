import test from 'node:test';
import assert from 'node:assert/strict';
import { InterviewService } from '../src/application/interview-service.js';
import { MemorySessionRepository } from '../src/infrastructure/memory-session-repository.js';
import { InterviewDirector } from '../src/application/interview-director.js';
import { selectRoleQuestions, selectUnplannedRoleQuestion, QUESTION_BANK } from '../src/domain/question-bank.js';
import { chooseProjectFocus } from '../src/domain/general-question-variety.js';
import Fastify from 'fastify';
import { interviewRoutes } from '../src/routes/interviews.js';

function setup(role = 'frontend-engineer', extra = {}) {
  const service = new InterviewService(new MemorySessionRepository());
  let now = 0;
  const director = new InterviewDirector({ now: () => now });
  function start(userId = 'fictional-owner', options = {}) {
    const result = service.start({ userId, role, level: 'Senior', ordinary: true,
      projectContext: 'Fictional checkout. Client-side submit flow.', ...extra, ...options });
    const session = service.getActiveSession(result.id, userId);
    session.maxDurationSeconds = 900;
    director.start(session); director.activate(session.id, userId);
    let event = 0;
    return { session, turn: (text, overrides = {}) => director.turn(session.id, userId, { eventId: String(++event), text, ...overrides }) };
  }
  return { start, director, advance: ms => now += ms };
}

test('four substantive project opening angles', () => {
  assert.deepEqual([0, .3, .6, .9].map(n => chooseProjectFocus(() => n)), ['contribution', 'design', 'bug', 'verification']);
  for (const focus of ['contribution', 'design', 'bug', 'verification']) {
    const { start } = setup(); const { session, turn } = start();
    // Controlled selection input, not a fixed candidate sentence lookup.
    session.questions[0].openingFocus = focus;
    const d = new InterviewDirector({ now: () => 0 }); d.start(session); d.activate(session.id, session.userId);
    const instruction = d.turn(session.id, session.userId, { eventId: 'answer', text: 'I built the client-side submit flow.' }).instruction;
    assert.match(instruction, /latest complete candidate answer/);
    assert.ok(instruction.includes('I built the client-side submit flow.'));
    assert.match(instruction, /do not assume|do not infer|Do not infer/);
    assert.equal(turn('Please repeat the question.').stage, 0);
  }
});

test('identical question, different answers produce answer-grounded instructions for all roles', () => {
  for (const role of Object.keys(QUESTION_BANK)) {
    const { start } = setup(role);
    const a = start().turn('I only reviewed the design.').instruction;
    const b = start().turn('I challenged its failure recovery because confirmation could be delayed.').instruction;
    assert.notEqual(a, b);
    assert.match(a, /what they challenged/);
    assert.match(b, /ask about its consequence instead/);
    assert.ok(b.includes('confirmation could be delayed'));
  }
});

test('recent delivered keys are avoided before relevance; exhausted choices reuse least recent', () => {
 for(const role of Object.keys(QUESTION_BANK)){
  const pool=QUESTION_BANK[role].fundamentals,context=pool.at(-1).terms.join(' ');
  const first=selectRoleQuestions(role,{context,variety:true,random:()=>0});
  const next=selectRoleQuestions(role,{context,variety:true,random:()=>0,recentQuestionIds:[first.fundamental.questionKey]});
  assert.notEqual(next.fundamental.questionKey,first.fundamental.questionKey);
  const all=pool.map(q=>q.questionKey);
  assert.equal(selectRoleQuestions(role,{context,variety:true,random:()=>0,recentQuestionIds:all}).fundamental.questionKey,all[0]);
 }
});

test('scarce choices and exhaustion remain bounded; no empty question or out-of-role fallback', () => {
  for (const role of Object.keys(QUESTION_BANK)) {
    const pool = QUESTION_BANK[role].fundamentals;
    const reserved = new Set(pool.slice(0, -1).map(q => q.questionKey));
    assert.equal(selectUnplannedRoleQuestion(role, 1, reserved, '', () => .8).questionKey, pool.at(-1).questionKey);
    reserved.add(pool.at(-1).questionKey);
    assert.equal(selectUnplannedRoleQuestion(role, 1, reserved, ''), null);
  }
});

test('equally relevant choices vary; trusted exhausted identifiers prefer least recent', () => {
  const a = selectRoleQuestions('frontend-engineer', { variety: true, random: () => 0 });
  const b = selectRoleQuestions('frontend-engineer', { variety: true, random: () => .99 });
  assert.notEqual(a.fundamental.topic, b.fundamental.topic);
  const bank = QUESTION_BANK['frontend-engineer'];
  const recent = bank.fundamentals.map(q => q.questionKey).reverse();
  const selected = selectRoleQuestions('frontend-engineer', { variety: true, recentQuestionIds: recent, random: () => .99 });
  assert.equal(selected.fundamental.questionKey, recent[0]);
});

test('planning, interruption, other accounts and restart do not masquerade as delivered history', () => {
  const original = Math.random; Math.random = () => .4;
  try {
    const fixture = setup();
    const first = fixture.start();
    fixture.start('another-owner').turn('I built a queue consumer.');
    fixture.start(); // Interrupted, unasked plan.
    assert.deepEqual(fixture.start().session.questions, first.session.questions);
    assert.deepEqual(setup().start().session.questions, first.session.questions);
    assert.throws(() => fixture.director.state(first.session.id, 'another-owner'), { statusCode: 404 });
    assert.equal(first.session.generalQuestionVariety, true);
    assert.equal(first.session.saveProgress, undefined); // No storage or consent mutation.
  } finally { Math.random = original; }
});

test('repeat, clarification, partial transcript and duplicate retry preserve intended question and deadline', () => {
  const { start, director, advance } = setup(); const { session, turn } = start();
  const initial = director.state(session.id, session.userId);
  for (const text of ['Please repeat the question.', 'What do you mean?', 'Give me a moment.']) {
    const result = turn(text);
    assert.equal(result.questionId, initial.questionId); assert.equal(result.stage, 0);
  }
  assert.equal(turn('I built', { final: false }).pending, true);
  const event = { eventId: 'stable', text: 'I implemented the interaction.' };
  assert.deepEqual(director.turn(session.id, session.userId, event), director.turn(session.id, session.userId, event));
  advance(1000); assert.equal(director.activate(session.id, session.userId).remainingSeconds, 899);
});

test('focused retries and experimental callers keep legacy selection and follow-up guidance', () => {
  for (const options of [{ focusArea: 'forms' }, { ordinary: false }]) {
    const { start } = setup(); const { session, turn } = start('owner', options);
    assert.equal(session.generalQuestionVariety, false);
    assert.equal(session.questions[0].openingFocus, undefined);
    assert.ok(!turn('I built a form.').instruction.includes('latest complete candidate answer'));
  }
});

test('actual general session route connects variety for nine role/level combinations; save-off writes nothing', async () => {
  const app = Fastify();
  const service = new InterviewService(new MemorySessionRepository());
  const planService = { repository: {}, reserveTrial: async () => ({ planId: 'free_trial' }) };
  // No persistent repository methods supplied: an unexpected storage access fails.
  await app.register(interviewRoutes, { service, planService, readinessRepository: {},
    requireAuth: async request => { request.user = { id: 'synthetic-route-owner' }; },
    phase1A: false, phase1B: false, phase1C: false });
  try {
    for (const role of Object.keys(QUESTION_BANK)) for (const level of ['Early career', 'Mid-level', 'Senior']) {
      const response = await app.inject({ method: 'POST', url: '/sessions', payload: {
        role, level, projectContext: 'Fictional submission project.', saveProgress: false,
      } });
      assert.equal(response.statusCode, 200, response.body);
      const result = response.json();
      const session = service.getActiveSession(result.id, 'synthetic-route-owner');
      assert.equal(session.generalQuestionVariety, true);
      assert.equal(session.saveProgress, false);
      assert.equal(result.maxDurationSeconds, 240);
      assert.equal(result.phase1A, false);
      assert.ok(result.questions[0].openingFocus);
    }
    const focused = await app.inject({ method: 'POST', url: '/sessions', payload: {
      role: 'frontend-engineer', level: 'Senior', focusArea: { title: 'Retry', prompt: 'Explain the existing question.' },
    } });
    assert.equal(focused.statusCode, 200, focused.body);
    assert.equal(service.getActiveSession(focused.json().id, 'synthetic-route-owner').generalQuestionVariety, false);
  } finally { await app.close(); }
});
