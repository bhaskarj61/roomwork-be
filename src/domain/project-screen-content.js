export const SCREEN_OPENERS = {
 'frontend-engineer':'Which user-facing behaviour did you personally implement?',
 'backend-engineer':'Which service or data decision did you personally own?',
 'fullstack-engineer':'Walk me through one feature you worked on from the screen to the database.',
};
export const SCREEN_ALTERNATES = {
 'frontend-engineer':[['performance','A release doubled first render time. What would you measure first?'],['accessibility','How would you check that a keyboard user can finish a form?']],
 'backend-engineer':[['query_performance','A database query became slow after a release. What would you inspect first?'],['cache_consistency','Customers see stale prices after an update. How would you diagnose the cause?']],
 'fullstack-engineer':[['latency','A page loads slowly. How would you separate browser time from API time?'],['uploads','A large upload stops halfway. How would the browser and server resume it?']],
};
// Reviewed task identities are server-owned. Wording and tags from a proposal
// cannot turn an old task into a new one.
export function screenTasks(role,level,topic='project') {
 const alternates={performance:[['measure','Which measurement would separate rendering time from network time?'],['verify','How would you check that the change improves first render?']],accessibility:[['check','What would you check when focus cannot reach the submit button?'],['verify','How would you verify the form with a keyboard?']],query_performance:[['query_diagnosis','How would you determine which part of the query is slow?'],['verify','How would you compare the execution plans before and after the release?']],cache_consistency:[['cache_tradeoff','How would you trace a stale price to its cache entry?'],['verify','How would you verify that an update invalidates the cached price?']],latency:[['trace','Which timing would locate the slow boundary between browser and API?'],['verify','How would you verify that your change improved that boundary?']],uploads:[['upload','How would an upload error reach the screen from your API?'],['verify','How would you verify that resuming preserves the uploaded file?']]};
 if(alternates[topic])return alternates[topic].map(([target,line])=>({key:`${role}:${topic}:${target}`,role,topic,decision:topic,constraint:target,target,line}));
 const senior=level==='senior',mid=level==='mid';
 const rows= role==='frontend-engineer'?[
 ['generic_ownership','Which implementation decision was yours?'],
 ['generic_failure','What could fail in the behaviour you implemented?'],
 ['ownership','Which decision in the path from config to screen was yours?'],
 ['failure',senior?'An older app receives a widget it cannot render. What should happen?':mid?'Which trade-off would you make between hiding an unsupported widget and showing a fallback?':'Suppose the server sends an unknown widget. What would the user see?'],
 ['recovery','An item cannot load. How would you help someone finish the task?'],
 ['required','What if the missing widget collects mandatory consent?'],
 ['verification','How would you test that fallback on an older client?'],
 ['state_application','Two sibling widgets share a temporary filter. Where should it live?'],
 ['state_reload','What survives a full page reload when there’s no saved copy?'],
 ['state_verification','How would you test that the filter resets after a page reload?'],
 ['visible_timeout','What should the screen show while the final payment status is unknown?'],
 ['interaction','How would you test one interaction with that search field?'],
 ]:role==='backend-engineer'?[
 ['generic_ownership','Which implementation decision was yours?'],
 ['generic_failure','What failure could break the service behaviour you described?'],
 ['ownership','Which service or data decision was yours?'],
 ['failure',senior?'A retry reaches a second server while the first request is running. How do you prevent two orders?':mid?'Where would you store the request ID so another worker can recognise a retry?':'What should your service do when the same order request arrives twice?'],
 ['coordination','What can the second server observe about that lock?'],
 ['verification','How would you test two writes arriving at once?'],
 ['inflight','What does the caller receive while the original request is still running?'],
 ['cache_tradeoff','What trade-off did you accept when a cached price becomes stale?'],
 ['query_diagnosis','How would you determine which part of the query is slow?'],
 ]:[
 ['generic_ownership','Which implementation decision was yours?'],
 ['generic_failure','What could fail between the screen and the server?'],
 ['ownership','Which parts of that feature did you personally implement?'],
 ['failure',senior?'After a timeout and a page refresh, how does the UI recover the correct order?':mid?'The order is saved but the response is lost. How does the page find the result?':'The request times out. What can the screen reliably tell the customer?'],
 ['resubmission','How would the server know whether this was a new order?'],
 ['identity','How would the browser and API recognise the original submission after a refresh?'],
 ['contract','What pending-status contract did you agree with the API team?'],
 ['verification','Which test proves one order was saved and the right confirmation appeared?'],
 ['upload','How would an upload error reach the screen from your API?'],
 ];
 return rows.map(([target,line])=>({key:`${role}:${topic}:${target}`,role,topic,decision:topic,constraint:target,target,line}));
}
export function mapScreenLevel(value) {
 const key=String(value).trim().toLowerCase();
 if(['early','early career · 0–2 years','early career','0–2 years'].includes(key))return 'early';
 if(['mid','mid-level · 3–5 years','mid-level','3–5 years'].includes(key))return 'mid';
 if(['senior','senior · 6+ years','6+ years'].includes(key))return 'senior';
 return null;
}
