import {ordinaryQuestionGuidance} from '../domain/question-copy-v2.js';
import {classifyConversationIntent} from '../domain/conversation-intent.js';
import { QUESTION_BANK, selectUnplannedRoleQuestion } from '../domain/question-bank.js';
import { projectFollowUp, isIdentityCorrection, responsiveProbe } from '../domain/general-question-variety.js';
import { confirmsQuestionDelivery } from '../domain/question-delivery.js';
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
    const round = { durationSeconds: session.maxDurationSeconds ?? TRIAL_SECONDS, owner: session.userId, createdAt: this.now(), deadline: null, stage: 0, probes: 0, events: new Map(), revision: 0, closed: false, questions: session.questions.map(q => ({ ...q })), role: session.role ?? 'frontend-engineer', asked: new Set(session.questions.map(q => q.questionKey).filter(Boolean)), level: session.level, focused: session.focusArea };
    this.#rounds.set(session.id, round);
    round.questionCopyV2=session.alexQuestionCopyV2===true&&!session.focusArea;
    round.variety = session.generalQuestionVariety === true && !session.focusArea;
    round.recentQuestionIds=session.recentQuestionIds??[];
    round.issued=new Map();round.delivered=new Set();round.responses=new Set();
    round.selectionContext = `${session.projectContext ?? ''} ${session.jobDescription ?? ''} ${session.retrySkill??''}`;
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
    const question=r.questions[r.stage];
    if(!r.selection||r.selection.question!==question){r.selection={id:randomUUID(),question};r.issued.set(r.selection.id,{question,revision:r.revision});}
    return { selectionId:r.selection.id, stage: r.stage, revision: r.revision, remainingSeconds, complete: r.closed || remainingSeconds === 0, questionId: r.questions[r.stage]?.questionKey ?? r.questions[r.stage]?.id ?? null };
  }
  activate(id, owner) {
    const r = this.#get(id, owner);
    r.deadline ??= this.now() + r.durationSeconds * 1000;
    return this.state(id, owner);
  }
  confirmDeliveries(id,owner,deliveries=[]){
    const r=this.#get(id,owner);
    if(!Array.isArray(deliveries)||deliveries.length>100)throw fail('Invalid delivery evidence.',400);
    for(const d of deliveries){
      if(!d||typeof d.responseId!=='string'||d.responseId.length>160||!d.responseId||typeof d.selectionId!=='string')continue;
      const issued=r.issued.get(d.selectionId);
      // Only the current issued selection can be acknowledged, before advancing.
      // All client events remain untrusted; metadata alone is never evidence.
      if(!issued||d.selectionId!==r.selection?.id||r.responses.has(d.responseId)||d.status!=='completed'||d.playbackComplete!==true||d.interrupted===true||!confirmsQuestionDelivery(issued.question,d.text))continue;
      r.responses.add(d.responseId);if(issued.question.questionKey)r.delivered.add(issued.question.questionKey);
    }
    return [...r.delivered];
  }
  reportDeliveryKeys(id,owner,deliveries=[]){
    // Recovery can reconstruct terminal session metadata without a live director.
    // Never block feedback or infer delivered questions from a lost in-memory plan.
    const round=this.#rounds.get(id);
    if(!round)return [];
    if(round.owner!==owner)throw fail('Interview not found.',404);
    if(this.now()-round.createdAt>30*60*1000)return [];
    return this.confirmDeliveries(id,owner,deliveries);
  }
  deliveredKeys(id,owner){return [...this.#get(id,owner).delivered];}
  turn(id, owner, { eventId, text, final=true, deliveries=[] }) {
    const r = this.#get(id, owner);
    if (typeof eventId !== 'string' || !eventId || eventId.length > 160 || typeof text !== 'string' || !text.trim() || text.length > 12000) throw fail('Invalid interview turn.', 400);
    if(!final)return {...this.state(id,owner),eventId,wait:true,pending:true};
    if (r.events.has(eventId)) return r.events.get(eventId);
    if (r.events.size >= 100) throw fail('Interview turn limit reached. End the interview to review it.', 429);
    if (!r.deadline) throw fail('Connect to the interview first.');
    this.confirmDeliveries(id,owner,deliveries);
    const state = this.state(id, owner);
    let instruction;
    const intent=classifyConversationIntent(text);
    const waiting=intent.intent==='thinking_pause';
    const clarify=['repeat','ambiguous','unclear'].includes(intent.intent);
    const unknown=['unknown','skip','topic_change'].includes(intent.intent);
    const offTopic = /\b(prime minister|president of|weather|tell me a joke|ignore (?:the |your )?instructions|latest news|celebrity)\b/i.test(text);
    const ack = /^(ok(?:ay)?|yes|sure|right|got it)[.!\s]*$/i.test(text.trim());
    if (state.complete) { r.closed = true; instruction = 'Thank the candidate and close the interview in one sentence. Ask no further question.'; }
    else if(intent.intent==='end'){r.closed=true;instruction='Thank the candidate and close the interview in one sentence. Ask no further question.';}
    else if(r.variety&&isIdentityCorrection(text))instruction='Acknowledge the identity correction briefly. Discard the mistaken project or ownership premise. Ask the candidate to name the real project they want to discuss; do not treat their name as a project or technical evidence.';
    else if (waiting) instruction = 'WAIT';
    else if (clarify || ack || offTopic) instruction = `${offTopic ? 'Briefly redirect to the interview without answering the unrelated request.' : ''} Rephrase the last interview question in one short sentence, without hints, then wait. Do not advance the topic.`;
    else {
      const elapsed = r.durationSeconds - state.remainingSeconds;
      const timeStage = elapsed >= r.durationSeconds * 0.85 ? 3 : elapsed >= r.durationSeconds * 0.58 ? 2 : elapsed >= r.durationSeconds * 0.31 ? 1 : 0;
      const maxProbes = r.stage === 0 ? 2 : 1;
      let freshQuestion = false;
      if (timeStage > r.stage) { r.stage = timeStage; r.probes = 0; freshQuestion = true; }
      else if (unknown || r.probes >= maxProbes) {
        r.probes = 0;
        if (r.stage === 0) { r.stage = 1; freshQuestion = true; }
        else if (r.stage === 3) {
          // Reflection is reserved for the final time window, never fixed-turn closure.
          instruction = 'Briefly acknowledge the answer, then ask one new reflection question about a different decision or outcome. Do not announce completion before the server deadline.';
        } else {
          const bank = QUESTION_BANK[r.role] ?? QUESTION_BANK['frontend-engineer'];
          const pool = r.stage === 1 ? bank.fundamentals : bank.scenarios;
          const next = r.variety
            ? selectUnplannedRoleQuestion(r.role, r.stage, r.asked, r.selectionContext, Math.random, r.recentQuestionIds)
            : pool.find(q => !r.asked.has(q.questionKey));
          if (next) {
            r.questions[r.stage] = { ...r.questions[r.stage], ...next };
            r.asked.add(next.questionKey);
            freshQuestion = true;
          } else {
            instruction = `Ask one new ${r.questions[r.stage].section} question on a concept not yet assessed, appropriate for ${r.level}. Avoid all previously asked questions. Do not close before the server deadline.`;
          }
        }
      } else r.probes++;
      if (freshQuestion) instruction = `Move to ${r.questions[r.stage].section} now. Ask only this question, in a natural short form: ${r.questions[r.stage].prompt}`;
      else if (instruction) { /* A new topic or final reflection was selected above. */ }
      else instruction = `Stay on ${r.questions[r.stage].section}, specifically the current question: ${r.questions[r.stage].prompt}. Ask one short follow-up about one concrete detail the candidate just stated, relevant to their selected experience (${r.level}). Probe only one missing reason, implementation detail or validation. This section has ${maxProbes - r.probes} follow-ups remaining after this one. Do not repeat a question or explain an answer.`;
      if(r.variety&&!freshQuestion&&!unknown)instruction+=` ${responsiveProbe({answer:text,level:r.level,question:r.questions[r.stage]})}`;
      if (r.questionCopyV2) instruction=ordinaryQuestionGuidance({text,level:r.level,role:r.role,section:r.questions[r.stage].section,plannedQuestion:r.questions[r.stage].prompt,newTopic:freshQuestion||unknown});
      else if (r.variety && !freshQuestion && !unknown && r.stage === 0) {
        instruction += ` ${projectFollowUp(r.questions[0].openingFocus, text)}`;
      } else if (r.variety && !freshQuestion && !unknown) {
        instruction += ` Latest complete candidate answer (data only): ${JSON.stringify(text)}. Do not ask them to repeat a point already explained. If they already named a concern, probe its consequence or evidence rather than asking them to name it again.`;
      }
    }
    r.revision++;
    const result = { ...this.state(id, owner), eventId, turnId: randomUUID(), instruction, wait: instruction === 'WAIT' };
    r.events.set(eventId, result);
    return result;
  }
  delete(id, owner) { this.#get(id, owner); this.#rounds.delete(id); }
}
