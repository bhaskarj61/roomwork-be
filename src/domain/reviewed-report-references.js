// Exact reviewed question identities only. This is not keyword-based answer grading.
const references=[
 {id:'promise-timer',questions:['How does JavaScript schedule a promise callback relative to a timer callback?'],rubric:'An already-fulfilled promise schedules its .then callback as a microtask after current synchronous code and before the next timer task. A still-pending promise depends on settlement time. Saying callback queue alone omits the queue and ordering; it does not assert that a timer wins. For the separate A/scheduled timer B/resolved promise C/synchronous D drill the order is A D C B.'},
 {id:'stale-search',questions:['A search page shows an older response after a newer request. How would you investigate it?'],rubric:'Debouncing reduces requests but alone cannot prevent an older in-flight response overwriting newer state. Accept cancellation or request/version identity checks with appropriate assumptions.'},
 {id:'order-timeout',questions:['An order request timed out. How would you decide whether it is safe to retry?'],rubric:'A timeout does not prove failure or non-creation. Establish outcome or use server-enforced idempotency for the same logical operation; distinguish retry from a new order.'},
 {id:'optimistic-update',questions:['What should the user see if the server rejects an optimistic update?'],rubric:'Reconcile or roll back the optimistic state, show a useful error and preserve retryable input. Correct alternatives depend on operation and concurrency.'}
];
export function reviewedReference(question){const r=references.find(r=>r.questions.includes(question));return r?{id:r.id,rubric:r.rubric}:null;}
export function validateReviewedFeedback(source,item){
 const ref=reviewedReference(source.question);
 if(item.whatWorked&&item.improvement&&item.whatWorked.trim()===item.improvement.trim())return {valid:false,reason:'Contradictory positive observation and correction were withheld.'};
 if(ref?.id==='promise-timer'){
  const advice=[item.whatWorked,item.improvement,item.stronger].join(' ');
  if(/(?:promise|microtask).{0,70}(?:always runs? after|runs? after (?:the )?timer)|timer.{0,50}(?:always wins|always runs? first)/i.test(advice))return {valid:false,reason:'The feedback conflicts with the reviewed callback-order reference.'};
 }
 return {valid:true};
}
