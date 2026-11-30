export const SKILLS = ['technical', 'reasoning', 'communication'];
export const TOPICS = ['project', 'fundamentals', 'scenario', 'reflection'];
export function skillProfile(reports, role) {
  const compatible = reports.filter(r => r.role === role && r.rubricVersion === 'readiness-v1');
  const skills = SKILLS.map(id => {
    const observations = compatible.filter(r => Number.isInteger(r.report.skillAssessment[id]?.rating)).slice(-5);
    const weight = observations.reduce((n, _, i) => n + i + 1, 0);
    const score = weight ? Math.round(observations.reduce((n, r, i) => n + r.report.skillAssessment[id].rating * 20 * (i + 1), 0) / weight) : null;
    return { id, score, samples: observations.length, trend: observations.map(r => ({ date:r.createdAt, score:r.report.skillAssessment[id].rating * 20 })) };
  });
  const topics = TOPICS.map(id => ({ id, assessed: compatible.some(r => r.report.topicCoverage?.some(t => t.topicId === id && t.assessed)) }));
  const coverage = Math.round(topics.filter(t => t.assessed).length / TOPICS.length * 100);
  const assessed = skills.filter(s => s.score !== null);
  return { role, rubricVersion:'readiness-v1', skills, topics, coverage, overall:coverage >= 60 && assessed.length ? Math.round(assessed.reduce((n,s)=>n+s.score,0)/assessed.length) : null };
}
export function makePrepTasks(reports, target, previous = [], today = new Date().toISOString().slice(0,10)) {
  const completed = previous.filter(t => t.completed);
  const latest = reports.filter(r => r.role === target.role).at(-1);
  const days = target.interviewDate ? Math.max(0, Math.min(7, Math.ceil((Date.parse(target.interviewDate) - Date.parse(today))/86400000))) : 7;
  if (!days) return completed;
  const focus = latest?.report.focusAreas ?? [];
  const profile = skillProfile(reports, target.role);
  const options = focus.map((f,i) => ({ key:`${latest.id}:focus:${i}`, title:f.title, prompt:f.practicePrompt, why:f.whatToImprove, kind:'drill' }));
  for (const t of profile.topics.filter(t => !t.assessed)) options.push({key:`diagnostic:${t.id}`,title:`Check ${t.id} skills`,prompt:`Explain one ${target.role} ${t.id} example, your reasoning and how you would verify it.`,why:'This topic has not yet been assessed.',kind:'diagnostic'});
  if (!options.length) options.push({key:'transfer',title:'Apply your learning to a new problem',prompt:latest?.report.nextPractice || 'Explain a recent engineering decision and its trade-offs.',why:'Check whether you can apply your learning to a fresh example.',kind:'transfer'});
  const tasks = Array.from({length:days},(_,i) => {
    const option = options[i % options.length]; const date = new Date(Date.parse(today)+i*86400000).toISOString().slice(0,10);
    const id = `${option.key}:${i}`;
    const existing = previous.find(t=>t.id===id);
    return { ...option, id, date:existing?.rescheduled ? existing.date : date, rescheduled:existing?.rescheduled || false, minutes:target.dailyMinutes, completed:false };
  }).filter(t=>!completed.some(c=>c.id===t.id));
  return [...completed,...tasks];
}
