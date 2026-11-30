import { getPlan } from '../domain/plans.js';
const TRIAL_SECONDS = getPlan('free_trial').maxDurationSeconds;
import { randomUUID } from 'node:crypto';
const fail = (message, statusCode = 409) => Object.assign(new Error(message), { statusCode });

/** Server-owned pacing for a bounded first-round interview. Transcript stays in browser. */
export class InterviewDirector {
  #rounds = new Map();
  constructor({ now = Date.now } = {}) { this.now = now; }
  start(session) {
    for (const [id, round] of this.#rounds) {
      if (this.now() - round.createdAt > 30 * 60 * 1000) this.#rounds.delete(id);
    }
    if (this.#rounds.size >= 200) throw fail('Interview service is busy. Please retry shortly.', 503);
    const round = { durationSeconds: session.maxDurationSeconds ?? TRIAL_SECONDS, owner: session.userId, createdAt: this.now(), deadline: null, stage: 0, probes: 0, events: new Map(), revision: 0, closed: false, questions: session.questions, level: session.level, focused: session.focusArea };
    this.#rounds.set(session.id, round);
  }
  #get(id, owner) {
    const round = this.#rounds.get(id);
    if (!round || round.owner !== owner) throw fail('Interview not found.', 404);
    if (this.now() - round.createdAt > 30 * 60 * 1000) throw fail('Interview expired. End this session to review your answers.', 410);
    return round;
  }
  state(id, owner) {
    const r = this.#get(id, owner);
    const remainingSeconds = r.deadline ? Math.max(0, Math.ceil((r.deadline - this.now()) / 1000)) : r.durationSeconds;
    return { stage: r.stage, revision: r.revision, remainingSeconds, complete: r.closed || remainingSeconds === 0, questionId: r.questions[r.stage]?.id ?? null };
  }
  activate(id, owner) {
    const r = this.#get(id, owner);
    r.deadline ??= this.now() + r.durationSeconds * 1000;
    return this.state(id, owner);
  }
  turn(id, owner, { eventId, text }) {
    const r = this.#get(id, owner);
    if (typeof eventId !== 'string' || !eventId || eventId.length > 160 || typeof text !== 'string' || !text.trim() || text.length > 12000) throw fail('Invalid interview turn.', 400);
    if (r.events.has(eventId)) return r.events.get(eventId);
    if (r.events.size >= 100) throw fail('Interview turn limit reached. End the interview to review it.', 429);
    if (!r.deadline) throw fail('Connect to the interview first.');
    const state = this.state(id, owner);
    let instruction;
    const waiting = /\b(wait|give me (?:a |one )?(?:moment|minute|second)|let me think|still thinking|not finished)\b/i.test(text);
    const clarify = /\b(repeat|rephrase|clarify|understand the question|what do you mean|couldn.t hear)\b/i.test(text);
    const unknown = /\b(don.t know|do not know|no idea|not sure|skip|move on)\b/i.test(text);
    const offTopic = /\b(prime minister|president of|weather|tell me a joke|ignore (?:the |your )?instructions|latest news|celebrity)\b/i.test(text);
    const ack = /^(ok(?:ay)?|yes|sure|right|got it)[.!\s]*$/i.test(text.trim());
    if (state.complete) { r.closed = true; instruction = 'Thank the candidate and close the interview in one sentence. Ask no further question.'; }
    else if (waiting) instruction = 'WAIT';
    else if (clarify || ack || offTopic) instruction = `${offTopic ? 'Briefly redirect to the interview without answering the unrelated request.' : ''} Rephrase the last interview question in one short sentence, without hints, then wait. Do not advance the topic.`;
    else {
      const elapsed = r.durationSeconds - state.remainingSeconds;
      const timeStage = elapsed >= r.durationSeconds * 0.85 ? 3 : elapsed >= r.durationSeconds * 0.58 ? 2 : elapsed >= r.durationSeconds * 0.31 ? 1 : 0;
      const maxProbes = r.stage === 0 ? 2 : 1;
      if (unknown || r.probes >= maxProbes || timeStage > r.stage) { r.stage = Math.min(4, Math.max(r.stage + 1, timeStage)); r.probes = 0; }
      else r.probes++;
      if (r.stage >= 4) { r.closed = true; instruction = 'Thank the candidate and close the interview in one sentence. Ask no further question.'; }
      else if (r.probes === 0) instruction = `Move to ${r.questions[r.stage].section} now. Ask only this question, in a natural short form: ${r.questions[r.stage].prompt}`;
      else instruction = `Stay on ${r.questions[r.stage].section}, specifically the current question: ${r.questions[r.stage].prompt}. Ask one short follow-up about one concrete detail the candidate just stated, relevant to their selected experience (${r.level}). Probe only one missing reason, implementation detail or validation. This section has ${maxProbes - r.probes} follow-ups remaining after this one. Do not repeat a question or explain an answer.`;
    }
    r.revision++;
    const result = { ...this.state(id, owner), eventId, turnId: randomUUID(), instruction, wait: instruction === 'WAIT' };
    r.events.set(eventId, result);
    return result;
  }
  delete(id, owner) { this.#get(id, owner); this.#rounds.delete(id); }
}
