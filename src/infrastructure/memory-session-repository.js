import { randomUUID } from 'node:crypto';

export class MemorySessionRepository {
  #sessions = new Map();

  create({ userId, role, level, projectContext, jobDescription = '', focusArea = null, interviewContext = 'general', questions }) {
    const session = { id: randomUUID(), userId, role, level, projectContext, jobDescription, focusArea, interviewContext, questions, answers: [], currentQuestionIndex: 0, status: 'active', createdAt: new Date().toISOString() };
    this.#sessions.set(session.id, session);
    return session;
  }

  get(id, userId) { const session = this.#sessions.get(id); return session?.userId === userId ? session : undefined; }

  // Production restart recovery is terminal-only. No media, prompts, resume,
  // transcript or director state is restored; this cannot issue a voice token.
  restoreTerminalMetadata({id,owner,role,level,createdAt}) {
    if(this.#sessions.has(id))return this.get(id,owner);
    const session={id,userId:owner,role,level,createdAt,status:'active',saveProgress:true,
      maxDurationSeconds:240,generalQuestionVariety:true,phase1A:false,phase1C:false,
      questions:[],answers:[],projectContext:'',jobDescription:'',interviewContext:'general',
      reportMetadata:{role,level,interviewDate:createdAt,elapsedSeconds:null,durationSource:null,freeScreen:true}};
    this.#sessions.set(id,session);return session;
  }

  addAnswer(id, userId, entry) {
    const session = this.get(id, userId);
    if (!session || session.status !== 'active') return null;
    if (session.questions[session.currentQuestionIndex]?.id !== entry.question.id) return null;
    session.answers.push(entry);
    session.currentQuestionIndex += 1;
    return session;
  }

  complete(id, userId, entry) {
    const session = this.addAnswer(id, userId, entry);
    if (!session) return null;
    session.status = 'completed';
    session.completedAt = new Date().toISOString();
    return session;
  }

  end(id, userId) {
    const session = this.get(id, userId);
    if (!session || session.status !== 'active') return null;
    session.status = 'completed';
    session.completedAt = new Date().toISOString();
    return session;
  }

  delete(id, userId) { const session = this.get(id, userId); return session ? this.#sessions.delete(id) : false; }
}
