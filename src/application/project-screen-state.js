import {classifyConversationIntent} from '../domain/conversation-intent.js';
/** Phase 1 session-only control primitives. Not activated by the live speech route.
 * A transport must validate proposals before audio playback before wiring this in.
 */
const roles = new Set(['frontend-engineer', 'backend-engineer', 'fullstack-engineer']);
const levels = new Set(['early', 'mid', 'senior']);
const normalize = value => String(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const fail = message => Object.assign(new Error(message), { statusCode: 409 });
const taskKey = task => JSON.stringify([task.role, task.decision, task.constraint, task.target].map(normalize));

export class ProjectScreenState {
  #items = new Map();
  #tasks = new Set();
  #lines = new Set();
  #excluded = new Set();
  #pending = null;
  #active = null;
  #closed = false;
  #version = 0;
  constructor({ sessionId, owner, role, level, deadline, now = Date.now }) {
    if (!sessionId || !owner || !roles.has(role) || !levels.has(level) || !Number.isFinite(deadline)) throw fail('Choose your role and experience.');
    Object.assign(this, { sessionId, owner, role, level, deadline, now });
  }
  #check(owner) { if (owner !== this.owner) throw fail('Interview not found.'); }
  get version() { return this.#version; }
  get active() { return this.#active ? structuredClone(this.#active) : null; }
  remaining() { return Math.max(0, Math.ceil((this.deadline - this.now()) / 1000)); }
  close(owner) {
    this.#check(owner);
    if (this.#closed) return false;
    this.#closed = true; this.#pending = null; this.#version++;
    return true;
  }
  offerSwitch(owner) { this.#check(owner); this.#pending = { type: 'switch', expires: this.now() + 30000 }; }
  commit(owner, { itemId, text, parentQuestionId, version, final = true }) {
    this.#check(owner);
    if (!final) return { action:'pending', additionalResponses:0 };
    if (this.#items.size >= 100) return { action: 'close', additionalResponses: 0 };
    if (!itemId || typeof text !== 'string' || !text.trim()) throw fail('Invalid interview input.');
    const previous = this.#items.get(itemId);
    if (previous) {
      if (previous.text !== text) previous.disputed = true;
      return { action: previous.text === text ? 'ignore' : 'reconcile', additionalResponses: 0 };
    }
    if (this.#closed || this.remaining() === 0) return { action: 'close', additionalResponses: 0 };
    if (version !== this.#version || parentQuestionId !== this.#active?.id) return { action: 'reconcile', additionalResponses: 0 };
    const item = { id: itemId, text, parentQuestionId, topic: this.#active?.topic, author: 'candidate', disputed: false, excluded: false };
    this.#items.set(itemId, item);
    const intent = classifyConversationIntent(text);
    const pending = this.#pending?.expires > this.now() ? this.#pending.type : null;
    this.#pending = null;
    let action = 'probe';
    if (intent.intent === 'end') action = 'end';
    else if (this.remaining() < 15) action = 'close';
    else if (['skip','topic_change'].includes(intent.intent) || (pending === 'switch' && intent.intent==='ack' && !/^ok(?:ay)?[.! ]*$/i.test(text))) action = 'switch';
    else if (intent.intent === 'repeat') action = 'repeat';
    else if (intent.intent === 'thinking_pause') action = 'wait';
    else if (intent.intent === 'ack') action = 'clarify';
    else if (pending === 'switch' && intent.intent === 'decline') action = 'application';
    else if (intent.intent === 'unknown') { action = 'offer_switch'; this.offerSwitch(owner); }
    else if (intent.intent === 'unclear') action = 'unclear';
    else if (intent.pending) action = 'clarify_intent';
    if (action === 'wait' && pending === 'switch') this.offerSwitch(owner);
    item.excluded = !intent.hasAnswer;
    item.pending = Boolean(intent.pending);
    item.intent = intent.intent;
    if (this.#active) this.#active.status = action === 'wait' ? 'delivered' : 'answered';
    // A clarification reply can confirm, omit, or add to retained evidence.
    const unresolved=[...this.#items.values()].filter(i=>i.id!==itemId&&i.pending&&(i.parentQuestionId===parentQuestionId||i.clarificationQuestionId===parentQuestionId));
    if(unresolved.length && !intent.pending){
      if(['technical_answer','self_correction'].includes(intent.intent)||intent.intent==='decline') unresolved.forEach(i=>i.pending=false);
      else if(['repeat','skip','topic_change'].includes(intent.intent)) unresolved.forEach(i=>{i.pending=false;i.excluded=true;});
    }
    if (action === 'switch' && this.#active) this.#excluded.add(this.#active.topic);
    this.#version++;
    const line = action === 'clarify' ? 'Could you explain what you mean?' : action === 'offer_switch' ? 'Would you like to try a different topic?' : action === 'repeat' ? this.#active?.line : action === 'clarify_intent' ? 'Was that part of your answer, or an interview request?' : null;
    return { action, line, intent:intent.intent, pending:item.pending, scoreUser: !item.excluded && !item.pending, inputId: itemId, version: this.#version };
  }
  /** Validate before synthesis; canonical metadata must come from reviewed selection,
   * never a model's self-assigned tag. No semantic guarantee is claimed for free text.
   */
  authorize(owner, { id, role, topic, decision, constraint, target, line, version, inputId, repeat = false }) {
    this.#check(owner);
    const item = inputId && this.#items.get(inputId);
    if (this.#closed || this.remaining() < 15 || version !== this.#version || this.#excluded.has(topic)) return null;
    if (!id || role !== this.role || !topic || !decision || !constraint || !target || typeof line !== 'string' || !line.trim()) return null;
    if (inputId && (!item || item.disputed)) return null;
    if (repeat) return this.#active?.line === line ? { ...this.#active, repeat: true } : null;
    if (this.#active?.status === 'planned') return null;
    if (line.trim().split(/\s+/).length > 25 || (line.match(/\?/g) ?? []).length > 1 || /(?:\b(?:excellent|solid answer|great answer|you should|the answer is|correct answer|that is correct|thats correct|you are correct)\b|^\s*correct\b)/i.test(line)) return null;
    const key = taskKey({ role, decision, constraint, target });
    if (this.#tasks.has(key) || this.#lines.has(normalize(line))) return null;
    this.#tasks.add(key); this.#lines.add(normalize(line));
    if(target==='clarify_intent')for(const entry of this.#items.values())if(entry.pending)entry.clarificationQuestionId=id;
    this.#active = { id, topic, line, key, status: 'planned', version, inputId };
    return this.active;
  }
  delivered(owner, id, version) {
    this.#check(owner);
    if (this.#closed || this.remaining() === 0 || version !== this.#version || this.#active?.id !== id || this.#active.status !== 'planned') return false;
    this.#active.status = 'delivered'; return true;
  }
  interrupt(owner, id) {
    this.#check(owner);
    if (this.#active?.id !== id || this.#closed) return false;
    this.#active.status = 'interrupted'; this.#version++;
    return true;
  }
  dispute(owner, id, { confirm = false, correction = '' } = {}) {
    this.#check(owner); const item = this.#items.get(id);
    if (!item) throw fail('Answer not found.');
    item.disputed = !confirm || (correction !== '' && correction !== item.text);
    // A correction is display-only. It never replaces original evidence.
    return { eligible: !item.disputed && !item.excluded, original: item.text, correction: correction !== item.text ? correction : '' };
  }
  pending(owner) {this.#check(owner);return [...this.#items.values()].filter(i=>i.pending).map(i=>({id:i.id,text:i.text}));}
  evidence(owner) {
    this.#check(owner);
    return [...this.#items.values()].filter(i => !i.excluded && !i.disputed && !i.pending && !this.#excluded.has(i.topic)).map(i => ({ id: i.id, text: i.text, parentQuestionId: i.parentQuestionId, topic:i.topic }));
  }
}
