import {config} from '../config.js';
import {redactContacts} from '../domain/contact-redaction.js';
import { createRound, buildPracticeSummary } from '../domain/interview.js';
import { getInterviewContext } from '../domain/interview-contexts.js';
import { getEngineeringRole, isEngineeringRole } from '../domain/engineering-roles.js';

export class InterviewService {
  #recentQuestions = new Map();
  constructor(repository) { this.repository = repository; }

  start({ userId, role, level, projectContext, jobDescription = '', focusArea = null, interviewContext = 'general', ordinary = false, deliveredQuestionIds = [], retrySkill = null }) {
    if (!isEngineeringRole(role)) throw Object.assign(new Error('Choose Frontend Engineer, Backend Engineer, or Full-stack Engineer.'), { statusCode: 400 });
    if (typeof level !== 'string' || !level.trim() || level.length > 60) throw Object.assign(new Error('Choose a valid experience level.'), { statusCode: 400 });
    projectContext=redactContacts(projectContext).text;jobDescription=redactContacts(jobDescription).text;
    const questionCopyV2=ordinary&&!focusArea&&config.alexQuestionCopyV2;
    const rotationKey = JSON.stringify([userId,role]);
    // General Realtime speech is freely phrased: a plan is not delivery evidence.
    // Use only proven keys recovered from consented saved reports; never invent delivery.
    const variety = ordinary && !focusArea;
    const recentQuestionIds = variety ? [...deliveredQuestionIds,...(retrySkill?.excludedKeys??[])] : this.#recentQuestions.get(rotationKey) ?? [];
    const questions = createRound(role, projectContext, { recentQuestionIds, jobDescription, variety, questionCopyV2, retrySkill });
    const selectedIds = questions.map(q=>q.questionKey).filter(Boolean);
    if (!variety) {
      this.#recentQuestions.delete(rotationKey);
      this.#recentQuestions.set(rotationKey, [...recentQuestionIds,...selectedIds].slice(-12));
    }
    if (this.#recentQuestions.size > 500) this.#recentQuestions.delete(this.#recentQuestions.keys().next().value);
    const context = getInterviewContext(interviewContext);
    const session = this.repository.create({ userId, role, level: String(level).slice(0, 60), projectContext: String(projectContext ?? '').slice(0, 10000), jobDescription: String(jobDescription ?? '').slice(0, 8000), focusArea, interviewContext: context.id, questions });
    session.generalQuestionVariety = variety;
    session.recentQuestionIds = variety ? [...recentQuestionIds] : [];
    session.retrySkill = retrySkill?.title??null;
    session.alexQuestionCopyV2 = questionCopyV2;
    return { id: session.id, mode: 'realtime', role: getEngineeringRole(role), interviewContext: context, questions: session.questions };
  }

  getActiveSession(id, userId) {
    const session = this.repository.get(id, userId);
    if (!session || session.status !== 'active') throw Object.assign(new Error('Interview session was not found or has ended.'), { statusCode: 404 });
    return session;
  }

  answer(id, userId, { questionId, answer, skipped = false }) {
    const session = this.repository.get(id, userId);
    if (!session || session.status !== 'active') throw Object.assign(new Error('Interview session was not found or has ended.'), { statusCode: 404 });
    const question = session.questions[session.currentQuestionIndex];
    if (question?.id !== questionId) throw Object.assign(new Error('Answer the current question before moving on.'), { statusCode: 400 });
    if (typeof answer !== 'string') throw Object.assign(new Error('Answer must be text.'), { statusCode: 400 });
    if (typeof skipped !== 'boolean') throw Object.assign(new Error('Skipped must be true or false.'), { statusCode: 400 });
    if (!skipped && !answer.trim()) throw Object.assign(new Error('Enter an answer or skip the question.'), { statusCode: 400 });
    if (answer.length > 12000) throw Object.assign(new Error('Answer is too long.'), { statusCode: 413 });
    const updated = this.repository.addAnswer(id, userId, { question, answer: answer ?? '', skipped: Boolean(skipped) });
    const nextIndex = updated.currentQuestionIndex;
    if (nextIndex >= updated.questions.length) return { complete: true };
    return { complete: false, question: updated.questions[nextIndex] };
  }

  complete(id, userId, { questionId, answer = '', skipped = false }) {
    const session = this.repository.get(id, userId);
    if (!session || session.status !== 'active') throw Object.assign(new Error('Interview session was not found or has ended.'), { statusCode: 404 });
    const last = session.questions.at(-1);
    if (session.currentQuestionIndex !== session.questions.length - 1 || questionId !== last.id) throw Object.assign(new Error('Complete the interview prompts in order.'), { statusCode: 400 });
    if (typeof answer !== 'string') throw Object.assign(new Error('Answer must be text.'), { statusCode: 400 });
    if (typeof skipped !== 'boolean') throw Object.assign(new Error('Skipped must be true or false.'), { statusCode: 400 });
    if (!skipped && !answer.trim()) throw Object.assign(new Error('Enter an answer or end the interview.'), { statusCode: 400 });
    if (answer.length > 12000) throw Object.assign(new Error('Answer is too long.'), { statusCode: 413 });
    const completed = this.repository.complete(id, userId, { question: last, answer, skipped: Boolean(skipped) });
    return buildPracticeSummary(completed.answers);
  }

  finish(id, userId, { questionId, answer = '', skipped = false }) {
    const session = this.repository.get(id, userId);
    if (!session || session.status !== 'active') throw Object.assign(new Error('Interview session was not found or has ended.'), { statusCode: 404 });
    const question = session.questions[session.currentQuestionIndex];
    if (!question || question.id !== questionId) throw Object.assign(new Error('Answer the current question before ending the session.'), { statusCode: 400 });
    if (typeof answer !== 'string') throw Object.assign(new Error('Answer must be text.'), { statusCode: 400 });
    if (typeof skipped !== 'boolean') throw Object.assign(new Error('Skipped must be true or false.'), { statusCode: 400 });
    if (!skipped && !answer.trim()) return buildPracticeSummary(this.repository.end(id, userId).answers);
    if (answer.length > 12000) throw Object.assign(new Error('Answer is too long.'), { statusCode: 413 });
    const completed = skipped ? this.repository.complete(id, userId, { question, answer: '', skipped: true }) : this.repository.complete(id, userId, { question, answer, skipped: false });
    return buildPracticeSummary(completed.answers);
  }

  discard(id, userId) {
    if (!this.repository.delete(id, userId)) throw Object.assign(new Error('Interview session was not found.'), { statusCode: 404 });
    return { deleted: true };
  }
}
