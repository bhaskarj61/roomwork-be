const CONTEXTS = {
  general: {
    label: 'Balanced general interview',
    prompt: 'Use a balanced engineering interview context: understand the candidate’s ownership, technical reasoning, trade-offs, communication, and ability to investigate a realistic problem.',
  },
  'startup-scaleup': {
    label: 'Startup / scale-up',
    prompt: 'Use a startup and scale-up engineering context that applies from early-stage teams through large unicorns. Depending on the candidate’s role and experience, explore ownership, ambiguity, pragmatic decisions, shipping, customer impact, and how engineering practices evolve with growth. Do not assume the company or team is small, and do not claim to imitate a particular employer.',
  },
  'product-tech': {
    label: 'Product & technology company',
    prompt: 'Emphasize product quality, customer impact, technical depth, iteration, and trade-offs across performance, reliability, and maintainability. Adapt to the selected engineering role and the candidate’s actual experience; do not claim to imitate a particular employer.',
  },
  'services-consulting': {
    label: 'IT services & consulting',
    prompt: 'Emphasize clarifying client and business requirements, adapting across domains, reliable delivery, sound fundamentals, and explaining technical trade-offs to stakeholders. Adapt to the selected engineering role and the candidate’s actual experience; do not claim to imitate a particular employer.',
  },
  'enterprise-mnc': {
    label: 'Large enterprise / MNC',
    prompt: 'Emphasize scale, reliability, security, maintainability, cross-team integration, and working effectively with established platforms and processes. Adapt to the selected engineering role and the candidate’s actual experience; do not claim to imitate a particular employer.',
  },
};

export function getInterviewContext(id = 'general') {
  return CONTEXTS[id] ? { id, ...CONTEXTS[id] } : { id: 'general', ...CONTEXTS.general };
}

export function isInterviewContext(id) {
  return Object.hasOwn(CONTEXTS, id);
}
