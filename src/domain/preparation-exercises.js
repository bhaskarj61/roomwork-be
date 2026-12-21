// Versioned baseline exercises. These discover evidence; they do not assert weakness.
const common = {
 project: ['Explain one decision you owned', 'Choose a recent feature. Explain the user problem, your personal contribution, one alternative you considered and how you checked the result.'],
 reflection: ['Revisit an engineering decision', 'Choose one decision from your project. Explain what new evidence would make you change it, and how you would test the alternative safely.'],
};
const tracks = {
 'frontend-engineer': {
  fundamentals: ['Explain local versus shared state', 'A search box has an open dropdown and a query used by several components. Which state stays local, which is shared, and why? Explain ownership separately from persistence.'],
  scenario: ['Prevent stale search results', 'A slow response for an older search replaces newer results. Explain how you would reproduce it, prevent outdated updates and test failures.'],
 },
 'backend-engineer': {
  fundamentals: ['Explain a database index trade-off', 'An API filters orders by customer and creation date. Propose an index, explain its write cost and describe how you would verify the query plan.'],
  scenario: ['Make retries safe for a create API', 'A client times out after creating an order and retries. Explain how you prevent duplicate orders, handle concurrent retries and test the failure path.'],
 },
 'fullstack-engineer': {
  fundamentals: ['Trace validation across UI and API', 'A checkout form validates in the browser. Explain what the server must validate again, how errors reach the UI and how you test the contract.'],
  scenario: ['Recover from an uncertain submission', 'The server saves a form but the browser times out. Explain safe retry behavior, duplicate prevention and how the UI communicates the uncertain result.'],
 },
};
export function baselineExercise(role, topic) {
 const [title,prompt] = common[topic] ?? tracks[role]?.[topic] ?? tracks['frontend-engineer'][topic];
 return {title,prompt,conceptId:`baseline-v1:${role}:${topic}`,objective:prompt,assessmentStatus:'not_assessed',activityType:'written-practice',launchRoute:'/progress'};
}
