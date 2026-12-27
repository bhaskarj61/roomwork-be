// Curated prompts, not claimed company questions. IDs stay stable for rotation.
const q = (id, topic, prompt, terms = []) => ({ questionKey:id, topic, prompt, terms });
export const QUESTION_BANK = {
  'frontend-engineer': {
    fundamentals: [
      q('fe-state','state','When would you keep state local instead of putting it in a shared store?', ['react','redux','mobx']),
      q('fe-effects','lifecycle','How do you prevent a subscription from being registered twice when a component mounts again?', ['react','websocket']),
      q('fe-async','async','How does JavaScript schedule a promise callback relative to a timer callback?', ['javascript','typescript']),
      q('fe-types','types','How would you safely handle an API response that does not match its TypeScript type?', ['typescript']),
      q('fe-a11y','accessibility','How would you make a custom dialog work correctly for keyboard users?', ['accessibility','aria']),
      q('fe-render','rendering','What makes a browser layout expensive, and how would you identify the cause?', ['css','browser']),
      q('fe-security','security','How would you display user-generated rich text without introducing script injection?', ['html','security']),
      q('fe-test','testing','What would you test to catch a broken checkout flow before releasing a UI change?', ['testing','jest','playwright']),
      q('fe-css','layout','When would you choose Grid instead of Flexbox for a responsive layout?', ['css','grid']),
      q('fe-bundle','delivery','How would you decide which parts of a large application to load on demand?', ['webpack','vite','performance']),
      q('fe-forms','forms','How would you make validation errors understandable and actionable on a long form?', ['forms','validation']),
      q('fe-realtime','realtime','How would you keep live updates correct after a WebSocket reconnects?', ['websocket','bidding','socket']),
    ],
    scenarios: [
      q('fe-search-race','async','A search page sometimes replaces the newest results with older ones. What would you investigate first?'),
      q('fe-keyboard-trap','accessibility','After a modal closes, keyboard users lose their place on the page. How would you diagnose that?'),
      q('fe-mobile-layout','layout','A checkout button is covered by the keyboard on a phone. How would you investigate and fix it?'),
      q('fe-slow-input','rendering','Typing into a form becomes slow as a result list grows. How would you find the bottleneck?'),
      q('fe-session-expiry','security','A session expires while a user is editing a form. How should the UI recover without losing their work?'),
      q('fe-update-order','realtime','In a live bidding page, updates arrive out of order. How would you prevent the displayed price from moving backwards?'),
      q('fe-production-error','testing','A new release produces a blank screen for a small group of users. How would you narrow down the cause?'),
      q('fe-slow-load','delivery','The application loads quickly on your laptop but slowly on low-end phones. What evidence would you collect first?'),
    ],
  },
  'backend-engineer': {
    fundamentals: [
      q('be-cache','caching','How would you decide whether caching a particular read is safe?', ['redis','cache']),
      q('be-sql','database','How would you investigate a database query that became slower as the table grew?', ['sql','postgresql','postgres','mysql']),
      q('be-concurrency','concurrency','How would you prevent two requests from selling the last item in stock?', ['java','transaction']),
      q('be-idempotency','api','How would you make a write operation safe to retry after a timeout?', ['rest','api','payment']),
      q('be-eventloop','runtime','What happens to other requests when Node.js runs a CPU-heavy task?', ['node.js','nodejs']),
      q('be-queue','messaging','How would you make a message consumer safe when a message is delivered twice?', ['kafka','queue','rabbitmq']),
      q('be-auth','security','What must an API verify before allowing a user to access another account’s resource?', ['auth','jwt','security']),
      q('be-observability','observability','How would you trace a slow request across several services?', ['microservices','tracing','metrics']),
      q('be-schema','evolution','How would you change a database schema while older application instances are still running?', ['migration','database']),
      q('be-timeout','resilience','How do you choose timeout and retry behavior for a slow dependency?', ['microservices','http']),
      q('be-tests','testing','How would you test a service that depends on an unreliable external API?', ['testing','integration']),
      q('be-deploy','operations','What should readiness checks prove before a new service receives traffic?', ['kubernetes','k8s','deployment']),
    ],
    scenarios: [
      q('be-latency','observability','An API’s p95 latency suddenly increases but its error rate stays low. What would you inspect first?'),
      q('be-duplicate-charge','api','A payment request times out and the client retries. How would you prevent a duplicate charge?'),
      q('be-queue-backlog','messaging','A queue backlog keeps growing even though all consumers are running. How would you investigate?'),
      q('be-pool','database','Requests fail intermittently because the database connection pool is exhausted. How would you find the cause?'),
      q('be-tenant-leak','security','A user reports seeing another account’s invoice. What would you do first?'),
      q('be-failing-dependency','resilience','A partner API becomes slow and your own API starts failing. How would you contain the impact?'),
      q('be-rollout','operations','A deployment passes health checks but causes failures only on one instance. How would you investigate?'),
      q('be-race','concurrency','Two workers sometimes process the same job at once. How would you prevent conflicting updates?'),
    ],
  },
  'fullstack-engineer': {
    fundamentals: [
      q('fs-validation','validation','How do you keep browser and server validation consistent without trusting the browser?', ['react','validation','api']),
      q('fs-contract','contracts','How would you roll out an API response change when old browser clients are still active?', ['rest','graphql','typescript']),
      q('fs-auth','security','How would you protect a logged-in user’s browser-to-API requests?', ['auth','session','jwt']),
      q('fs-transactions','consistency','How would you keep a UI consistent when one step of a multi-step server operation fails?', ['transaction','workflow']),
      q('fs-testing','testing','Which tests would you use for a feature that crosses the UI, API and database?', ['testing','playwright']),
      q('fs-upload','files','How would you make file uploads safe across the browser and backend?', ['upload','storage']),
      q('fs-observe','observability','How would you trace a slow user interaction from the browser to its database query?', ['performance','sql','tracing']),
      q('fs-pagination','data','How would you paginate a list that changes while the user is browsing it?', ['database','pagination']),
      q('fs-events','realtime','How would a browser learn that a long-running server job has finished?', ['websocket','queue','events']),
      q('fs-release','delivery','How would you release a feature that requires coordinated UI and backend changes?', ['deployment','release']),
      q('fs-a11y','accessibility','How would you make server-side validation failures accessible in the browser?', ['accessibility','forms']),
      q('fs-config','architecture','Where would you draw the boundary between configurable UI behavior and server-owned business rules?', ['configuration','architecture']),
    ],
    scenarios: [
      q('fs-timeout','consistency','An order is saved, but the browser shows a timeout. How would you let the user safely recover?'),
      q('fs-stale-client','contracts','An older browser tab breaks after a backend release. How would you diagnose and prevent that?'),
      q('fs-upload-failure','files','Large uploads often fail near completion on mobile networks. How would you improve the flow?'),
      q('fs-missing-event','realtime','A server job finishes, but the UI stays on “processing.” How would you investigate?'),
      q('fs-permissions','security','A button is hidden for a user, but they can still perform its action through the API. What needs to change?'),
      q('fs-validation-errors','accessibility','A valid-looking form is rejected by the API with an unclear error. How would you improve the experience?'),
      q('fs-slow-feature','observability','A dashboard is slow, and neither frontend nor backend metrics clearly explain why. How would you trace it?'),
      q('fs-release-failure','delivery','A feature works for new users but fails for existing users after rollout. What would you check first?'),
    ],
  },
};

function matchesTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text);
}
function choose(pool, { recentQuestionIds, context, random, avoidTopic, avoidTopics = [], recentTopics = [], preferredTopics = [], variety }) {
  const newFamily=pool.filter(q=>!avoidTopics.includes(q.topic));
  if(newFamily.length)pool=newFamily;
  const intentional=pool.filter(q=>preferredTopics.includes(q.topic));
  if(intentional.length)pool=intentional;
  let eligible = pool.filter(q => !recentQuestionIds.includes(q.questionKey));
  if (!eligible.length) {
    eligible = pool; // Exhaustion permits reuse, never an empty interview.
    if (variety) {
      const oldest = Math.min(...pool.map(q => recentQuestionIds.lastIndexOf(q.questionKey)));
      eligible = pool.filter(q => recentQuestionIds.lastIndexOf(q.questionKey) === oldest);
    }
  }
  if(variety){
    const coveredFamilies=new Set(recentTopics);
    const freshFamily=eligible.filter(q=>!coveredFamilies.has(q.topic)&&q.topic!==avoidTopic);
    if(freshFamily.length)eligible=freshFamily;
  }
  if (variety) {
    // Novelty first within the selected role; relevance ranks the unused choices.
    const relevance=q=>q.terms.filter(term=>matchesTerm(context,term)).length;
    const highest=Math.max(...eligible.map(relevance));
    eligible=eligible.filter(q=>relevance(q)===highest);
  }
  const differentTopic = eligible.filter(q => q.topic !== avoidTopic);
  if (differentTopic.length) eligible = differentTopic;
  const weighted = eligible.map(q => ({ q, weight:1 + Math.min(2,q.terms.filter(term => matchesTerm(context,term)).length) }));
  let draw = Math.max(0,Math.min(0.999999,random())) * weighted.reduce((n,item)=>n+item.weight,0);
  for (const item of weighted) { draw -= item.weight; if (draw < 0) return item.q; }
  return weighted.at(-1).q;
}
export function selectRoleQuestions(roleId, { recentQuestionIds = [], context = '', random = Math.random, variety = false, retrySkill = null } = {}) {
  const bank = QUESTION_BANK[roleId];
  const recentTopics=[...bank.fundamentals,...bank.scenarios].filter(q=>recentQuestionIds.includes(q.questionKey)).map(q=>q.topic);
  const preferredTopics=retrySkill?.topics??[];
  const fundamental = choose(bank.fundamentals, {recentQuestionIds,recentTopics,preferredTopics,context,random,variety});
  const scenario = choose(bank.scenarios, {recentQuestionIds,recentTopics,preferredTopics,context,random,avoidTopic:fundamental.topic,avoidTopics:preferredTopics.length?[]:[fundamental.topic],variety});
  // Never send matching metadata or evaluation guidance as candidate content.
  const publicQuestion = ({questionKey,topic,prompt})=>({questionKey,topic,prompt});
  return { fundamental:publicQuestion(fundamental), scenario:publicQuestion(scenario) };
}

export function selectUnplannedRoleQuestion(roleId, stage, plannedIds, context, random = Math.random, recentQuestionIds = []) {
  const bank = QUESTION_BANK[roleId];
  const pool = (stage === 1 ? bank.fundamentals : bank.scenarios)
    .filter(q => !plannedIds.has(q.questionKey));
  const all=[...bank.fundamentals,...bank.scenarios];
  const avoidTopics=all.filter(q=>plannedIds.has(q.questionKey)).map(q=>q.topic);
  const recentTopics=all.filter(q=>recentQuestionIds.includes(q.questionKey)).map(q=>q.topic);
  return pool.length ? choose(pool, { recentQuestionIds, recentTopics, avoidTopics, context, random, variety: true }) : null;
}
