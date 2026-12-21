/** Project-screen projection from reviewed observations and attributable evidence.
 * Kept outside the active numeric report pipeline until its transport is approved.
 */
export function projectScreenFeedback({ role, level, evidence, observations, excludedIds = [] }) {
  const inputs = new Map(evidence.filter(e => e.author === 'candidate' && !e.disputed && !e.excluded && !excludedIds.includes(e.id)).map(e => [e.id, e]));
  const priority = { misconception: 0, partial: 1, supported: 2 };
  const eligible = observations.filter(o => {
    const input = inputs.get(o.inputId);
    return input && Object.hasOwn(priority, o.status) && o.quote?.trim() && input.text.includes(o.quote)
      && typeof o.nextQuestion === 'string' && o.nextQuestion.trim() && typeof o.hint === 'string';
  }).sort((a,b) => priority[a.status] - priority[b.status] || [...inputs.keys()].indexOf(b.inputId) - [...inputs.keys()].indexOf(a.inputId));
  const chosen = eligible[0];
  const base = { role, level, notAssessed: ['Coding', 'System design', 'Leadership'] };
  if (!chosen) return { ...base, empty: true, heading: 'No answers to review' };
  return {
    ...base, empty: false, inputId: chosen.inputId, quote: chosen.quote,
    topic: chosen.topic,
    demonstrated: chosen.demonstrated?.trim() || 'There wasn’t enough evidence to identify a strength yet.',
    needed: chosen.needed?.trim() || 'You covered the main decision. Try it under a new constraint.',
    nextQuestion: chosen.nextQuestion, hint: chosen.hint,
  };
}
