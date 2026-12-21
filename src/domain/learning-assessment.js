// Keep coaching evidence separate from independent, comparable observations.
export const LEARNING_RUBRIC_VERSION = 'concept-v1';
const normalized = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function learningAssessment(attempt, report, priorAttempts) {
  const technical = report.skillAssessment.technical;
  const reasoning = report.skillAssessment.reasoning;
  const reliable = report.evidenceLevel === 'useful'
    && report.answerFeedback.some(item => item.turnId === 'answer')
    && [technical, reasoning].every(skill => skill.evidenceTurnIds?.includes('answer') && Number.isInteger(skill.rating));
  const comparable = priorAttempts.filter(a => a.id !== attempt.id && a.conceptId === attempt.conceptId
    && a.rubricVersion === attempt.rubricVersion && a.assessment?.score != null);
  const previous = comparable.at(-1);
  const score = reliable ? Math.min(technical.rating, reasoning.rating) : null;
  const copied = priorAttempts.some(a => a.id !== attempt.id && a.conceptId === attempt.conceptId
    && (normalized(a.answer) === normalized(attempt.answer)
      || a.report?.answerFeedback.some(f => normalized(f.improvedAnswer) === normalized(attempt.answer))));
  const transfer = attempt.phase === 'transfer' && !copied && reliable && score >= 4;
  return {
    conceptId: attempt.conceptId, questionId: attempt.questionId, rubricVersion: attempt.rubricVersion,
    mode: attempt.kind, difficulty: attempt.difficulty ?? 'standard',
    status: !reliable ? 'not_assessed' : transfer ? 'demonstrated_transfer' : 'assessed',
    score, evidenceStatus: reliable ? 'useful' : report.evidenceLevel,
    evidenceTurnIds: reliable ? ['answer'] : [],
    nextAction: report.nextPractice,
    comparison: previous && score != null ? { previousAttemptId: previous.id, previousScore: previous.assessment.score, change: score - previous.assessment.score } : null,
    transferBlockedReason: attempt.phase === 'transfer' && copied ? 'This answer repeats an earlier answer or supplied example. Fresh reasoning is needed to demonstrate transfer.' : null,
  };
}
