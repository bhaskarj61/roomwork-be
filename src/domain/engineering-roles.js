const ENGINEERING_ROLES = {
  'frontend-engineer': {
    id: 'frontend-engineer', label: 'Frontend Engineer', shortLabel: 'FRONTEND',
    focus: 'JavaScript and TypeScript, browser behavior, UI architecture, accessibility, security, testing, performance, and API integration',
    fundamentalsLabel: 'Frontend fundamentals', scenarioLabel: 'Frontend product scenario',
    noResumeProject: 'Tell me about a frontend project you worked on recently. What problem did it solve, and what part did you personally own?',
  },
  'backend-engineer': {
    id: 'backend-engineer', label: 'Backend Engineer', shortLabel: 'BACKEND',
    focus: 'API design, data integrity, service reliability, persistence, security, performance, and operational troubleshooting',
    fundamentalsLabel: 'Backend fundamentals', scenarioLabel: 'Backend systems scenario',
    noResumeProject: 'Tell me about a backend project you worked on recently. What problem did it solve, and what part did you personally own?',
  },
  'fullstack-engineer': {
    id: 'fullstack-engineer', label: 'Full-stack Engineer', shortLabel: 'FULL-STACK',
    focus: 'end-to-end feature design across browser, API, data, testing, security, and production behavior',
    fundamentalsLabel: 'End-to-end engineering fundamentals', scenarioLabel: 'Full-stack product scenario',
    noResumeProject: 'Tell me about a full-stack feature you worked on recently. What problem did it solve, and which parts did you personally own?',
  },
};

export function getEngineeringRole(id = 'backend-engineer') {
  return ENGINEERING_ROLES[id] ?? ENGINEERING_ROLES['backend-engineer'];
}

export function isEngineeringRole(id) {
  return Object.hasOwn(ENGINEERING_ROLES, id);
}
