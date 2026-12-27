import { selectRoleQuestions } from './question-bank.js';
import { getEngineeringRole } from './engineering-roles.js';
import { chooseProjectFocus, projectOpening } from './general-question-variety.js';

export function createRound(roleId = 'backend-engineer', projectContext = '', options = {}) {
  // Keep compatibility for callers from older local frontend bundles that sent notes first.
  if (typeof roleId === 'string' && !['frontend-engineer', 'backend-engineer', 'fullstack-engineer'].includes(roleId)) {
    projectContext = roleId;
    roleId = 'backend-engineer';
  }
  const role = getEngineeringRole(roleId);
  const context = String(projectContext ?? '').trim().slice(0, 10000);
  const selected = selectRoleQuestions(role.id, { ...options, context: `${context} ${String(options.jobDescription ?? '').slice(0,8000)} ${options.retrySkill?.title??''}` });
  const projectPrompt = context
    ? `Choose one ${role.label.toLowerCase()} project from your résumé. What was your main responsibility in that project?`
    : role.noResumeProject;
  const openingFocus=options.variety?chooseProjectFocus(options.random):null;
  return [
    { id: 'project', prompt: openingFocus?projectOpening(openingFocus,!!context,role.label):options.questionCopyV2 ? 'Which project would you like to discuss?' : projectPrompt, ...(openingFocus ? { openingFocus } : {}), guidance: 'Start with the problem and your role. Then explain one decision and what changed because of your work.', section: 'Project ownership', sectionIndex: 0 },
    { id: 'fundamentals', ...selected.fundamental, guidance: 'Probe one reason or implementation detail; do not reveal the expected answer.', section: role.fundamentalsLabel, sectionIndex:1 },
    { id: 'scenario', ...selected.scenario, guidance: 'Ask for one next diagnostic step and the evidence that would support it.', section: role.scenarioLabel, sectionIndex:2 },
    { id: 'reflection', prompt: 'Looking back at the project you described, what would you improve first and why?', guidance: 'Explain the trade-off and what evidence would change your decision.', section: 'Reflection', sectionIndex: 3 },
  ];
}

export function buildPracticeSummary(answers) {
  return {
    answers: answers.map(({ question, answer, skipped }) => ({
      section: question.section,
      prompt: question.prompt,
      answer: skipped ? '' : answer,
      wordCount: skipped || !answer ? 0 : answer.trim().split(/\s+/).length,
    })),
    mode: 'scripted-local',
    note: 'This is a practice transcript summary, not an AI or technical evaluation.',
  };
}
