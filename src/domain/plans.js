// Canonical product catalog. Price ideas are display-only until checkout is enabled.
export const PLAN_CATALOG = Object.freeze([
  {
    id: 'free_trial', name: 'Free interview', pricePaise: 0, billingPeriod: 'one-time',
    interviewCredits: 1, interviewType: 'mini', maxDurationSeconds: 4 * 60,
    features: ['One short diagnostic, up to 4 minutes', 'Evidence-based AI debrief', 'A focused next step'],
    availability: 'available', checkoutEnabled: false,
  },
  {
    id: 'starter', name: 'Starter', pricePaise: 9900, billingPeriod: 'one-time',
    interviewCredits: 1, interviewType: 'standard', maxDurationSeconds: 15 * 60,
    features: ['One standard interview up to 15 minutes', 'Role-specific interview track', 'Evidence-based AI debrief', 'Specific improvement actions'],
    availability: 'planned', checkoutEnabled: false,
  },
  {
    id: 'prep_pack', name: 'Interview preparation', pricePaise: 39900, billingPeriod: 'one-time',
    interviewCredits: 5, interviewType: 'standard', maxDurationSeconds: 15 * 60,
    features: ['Five standard interviews up to 15 minutes each', 'Frontend, backend, or full-stack track', 'Debrief after each session', 'Session history and progress summary'],
    availability: 'planned', checkoutEnabled: false,
  },
  {
    id: 'pro_monthly', name: 'Pro', pricePaise: 69900, billingPeriod: 'monthly',
    interviewCredits: 10, interviewType: 'standard', maxDurationSeconds: 15 * 60,
    features: ['Ten standard interviews up to 15 minutes each per month', 'Résumé-informed interviews', 'Evidence-based skill snapshots', 'Progress across the monthly cycle'],
    availability: 'planned', checkoutEnabled: false,
  },
]);

export const getPlan = (id) => PLAN_CATALOG.find((plan) => plan.id === id) ?? null;
