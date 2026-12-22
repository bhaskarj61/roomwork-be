// Report-only compatibility and disclosure policy. Pure, read-only; no evaluator calls.
// Mirrored byte-for-byte in both separately deployable checkouts; regression pins equality.
const clean=v=>typeof v==='string'?v.trim():'';
const sentence=v=>{const t=clean(v).match(/^[\s\S]*?[.!?](?=\s|$)|^[\s\S]+$/)?.[0]??'';return t.length>190?t.slice(0,187)+'…':t;};
const norm=v=>clean(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const NO_EVIDENCE='There wasn’t enough clear conversation to assess this interview.';
export function reportOnlyExcluded(value){
 const t=norm(value);
 return !t||/^(?:m+|h+m+|u+h+|u+m+|ok(?:ay)?|yes|yeah|yep|no|right|sure|thanks|thank you|got it|i see|go on|please continue)$/.test(t)||/^(?:(?:sorry|please) )?(?:can|could|would) you (?:please )?(?:repeat|rephrase|clarify|explain) (?:that|this|the question|your question)(?: please)?$/.test(t)||/^(?:what (?:do you mean|was the question)|i (?:don t|do not|didn t|did not) understand(?: the question)?|(?:please )?(?:repeat|skip|rephrase) (?:this |the )?question|(?:please )?end (?:this |the )?interview|(?:wait )?(?:let me think|give me (?:a |one )?moment))$/.test(t);
}
// Two disclosure channels: candidate facts are extractive; coaching is prospective
// or general technical explanation. A model's changed subject/tense cannot establish
// personal ownership, completed work, or a measurement. Each clause is checked, so
// a harmless first sentence does not launder an unsupported later accomplishment.
const hypothetical=/^\s*(?:for example[, :]*)?(?:(?:if|suppose|imagine|consider)\b|(?:I|we|you) (?:would|could|should|might)\b)/i;
const directive=/^\s*(?:explain|describe|state|name|compare|retain|keep|check|verify|review|consider|outline|show|discuss|distinguish|use|preserve|test|include|clarify|identify|mention|make|avoid|add|separate|give|specify|connect|trace|define|measure)\b/i;
const experienceSubject=/\b(?:I|we|my|our|you|your|the candidate|their team)\b/i;
const pastVerb=/(?:\b(?:was|were|had|did|built|led|wrote|ran|made|chose|took|sent|found|brought|kept|gave|got|set)\b|\b[\p{L}]+ed\b)/iu;
const factualClause=/\b(?:the|a|an|this|that|these|those|its|their)\s+[\p{L}][\p{L}\s'’/-]{0,70}\s+(?:saved|delivered|achieved|reduced|improved|released|migrated|implemented|tested|owned|used|was|were|had|built|led)\b/iu;
export function supportedWording(value,source){
 const t=clean(value);if(!t)return '';
 for(const part of t.match(/[^.!?]+[.!?]?/g)??[t]){
  const clause=part.trim();if(!clause)continue;
  if(norm(source).includes(norm(clause)))continue;
  if(hypothetical.test(clause))continue;
  // Imperatives describe a possible next action, never a completed achievement.
  if(directive.test(clause)&&!/(?:(?<!how )\b(?:I|we|you|the candidate|your team)\s+(?:was|were|had|[\p{L}]+ed|built|led)\b)/iu.test(clause))continue;
  if(experienceSubject.test(clause)||factualClause.test(clause))return '';
  if([...clause.matchAll(/\b\d+(?:\.\d+)?(?:%|\s*(?:hours?|ms|seconds?|users?))?\b/g)].some(m=>!norm(source).includes(norm(m[0]))))return '';
  // Unquoted completed-event prose is not technical guidance. Participles before
  // technical nouns ("an already queued reaction") remain general explanation.
  if(pastVerb.test(clause)&&!/^(?:an? already (?:queued|fulfilled|resolved)|a (?:still )?pending|the (?:queued|fulfilled|resolved))\b/i.test(clause))return '';
 }
 return t;
}
// Technical uncertainty is a separate channel from candidate accomplishments.
// This narrow grammatical form cannot establish a personal action or a metric.
export function technicalWording(value,source){
 const clauses=clean(value).match(/[^.!?]+[.!?]?/g)??[];
 return clauses.map(c=>c.trim()).filter(c=>{
  if(supportedWording(c,source))return true;
  if(experienceSubject.test(c)||/\b(?:the|a) team\b/i.test(c)||/\d/.test(c))return false;
  return /^(?:an?|the) [a-z][a-z -]{0,60} (?:does not|doesn't|cannot|can't) (?:prove|establish|guarantee|confirm|mean|imply)\b/i.test(c)||/^(?:an?|the|this) (?:[a-z-]+ ){0,8}(?:makes|helps|shows|distinguishes|clarifies|separates|means|gives|provides)\b/i.test(c);
 }).join(' ');
}
const substantive=value=>{
 const t=clean(value),n=norm(t);return t.length>=20&&n.split(' ').length>=4&&!/^(?:n a|none|not assessed|not enough evidence|good answer|great answer|nice answer|this is a (?:good|great) answer|review (?:this|the|your) (?:answer|question)|review the question and your answer|add (?:more|some) detail|provide (?:more|some) detail|explain (?:more|your answer)|try again|keep practicing|feedback (?:is )?unavailable)\b/.test(n);
};
const notQuote=(value,quote)=>norm(value)&&!norm(quote).includes(norm(value))?value:'';
function supportedTake(f,worked,observation){
 if(substantive(observation)&&!hypothetical.test(observation)&&!directive.test(observation))return observation;
 const t=norm(worked),topic=topicLabel(f).replace(/[.!?]$/,'').toLowerCase();
 if(/\b(?:my|our|the) team\b/.test(t)&&/\bi (?:only |personally )?/.test(t))return 'You distinguished your contribution from the team’s work.';
 if(/\bi (?:built|implemented|owned|wrote|designed|developed|led)\b/.test(t))return /\b(?:test|tested|testing|verified|validated|checked|measured)\b/.test(t)?'Your answer connects a specific contribution with how you checked it.':'You made your contribution clear by naming the work you owned.';
 return `Your answer explains a concrete point about ${topic}.`;
}
export function topicLabel(feedback){
 const proposed=clean(feedback.reportDetail?.skill||feedback.heading);
 if(proposed&&supportedWording(proposed,clean(feedback.excerpt))&&!/^(?:answer review|describe verification|explain your failure check|add (?:more )?detail|technical skills?|communication)$/i.test(proposed))return proposed;
 // The question is server-bound evidence. Never cut it into an arbitrary word
 // fragment; the component wraps long headings and retains the original detail.
 return clean(feedback.question)||'Your answer';
}
export function projectReportForDisplay(input={}){
 const report=structuredClone(input),edits=new Set((report.evidenceEdits??[]).map(e=>e.turnId));
 const counts=new Map();for(const f of report.answerFeedback??[])if(f?.turnId)counts.set(f.turnId,(counts.get(f.turnId)??0)+1);
 const eligible=[],unknown=[];
 for(const f of report.answerFeedback??[]){
  if(!f||typeof f.turnId!=='string'||counts.get(f.turnId)!==1||edits.has(f.turnId)||f.sourceTurnIds?.some(id=>edits.has(id)))continue;
  const quote=clean(f.excerpt),question=clean(f.question),status=f.status;
  if(!['Supported','Partly answered','Needs correction'].includes(status)||!quote||reportOnlyExcluded(quote)||!question||['uncertain','interrupted','omitted','disputed'].includes(f.quality)){
   unknown.push({turnId:f.turnId,status:'Not enough evidence',reason:!question?'The original question is unavailable. This answer was not assessed.':'No clear, permitted answer is available for assessment.'});continue;
  }
  const safe=v=>supportedWording(v,quote),technical=v=>technicalWording(v,quote);
  const d=f.reportDetail??{},highlight=clean(d.highlight||f.supportedExcerpt);
  const worked=clean(f.whatWorked)&&norm(quote).includes(norm(f.whatWorked))?clean(f.whatWorked):'';
  const why=notQuote(technical(f.why),quote),correction=notQuote(technical(f.correction),quote);
  const keep=notQuote(technical(d.keep)|| (status==='Supported'?correction:''),quote);
  const suppliedObservation=notQuote(technical(d.observation),quote);
  const useful=status==='Supported'?(substantive(why)||substantive(keep)||substantive(suppliedObservation))&&(!!worked||substantive(keep)||substantive(suppliedObservation)):substantive(correction);
  if(!useful){unknown.push({turnId:f.turnId,status:'Not enough evidence',reason:'No substantive, source-supported feedback survived validation.'});continue;}
  const observation=status==='Supported'?supportedTake(f,worked,suppliedObservation):correction;
  eligible.push({...f,question,excerpt:quote,status,heading:topicLabel(f),whatWorked:worked,why,correction:status==='Supported'?'':correction,improvedAnswer:technical(f.improvedAnswer),nextExercise:'',reportDetail:{skill:topicLabel(f),observation,highlight:highlight&&quote.includes(highlight)?highlight:'',keep:substantive(keep)?keep:''}});
 }
 const rank=f=>f.status==='Needs correction'?0:f.status==='Partly answered'?1:2;
 const ranked=[...eligible].sort((a,b)=>rank(a)-rank(b)||(a.turnId===report.reportDisplay?.primaryTurnId?-1:b.turnId===report.reportDisplay?.primaryTurnId?1:0));
 const tips=[],seen=new Set(),ids=new Set();
 for(const f of ranked){
  const original=report.reportDisplay?.suggestions?.find(s=>s.turnId===f.turnId);
  const action=(f.status==='Supported'?f.reportDetail.keep:(technicalWording(original?.action,f.excerpt)||f.correction))||(f===ranked[0]?'Review this answer against the original question.':'');
  if(!action||seen.has(norm(action))||ids.has(f.turnId))continue;
  seen.add(norm(action));ids.add(f.turnId);tips.push({turnId:f.turnId,title:supportedWording(original?.title,f.excerpt)||f.heading,action});if(tips.length===3)break;
 }
 const primary=eligible.find(f=>f.turnId===tips[0]?.turnId)||ranked[0];
 report.answerFeedback=eligible;
 report.answerCoverage=[...(report.answerCoverage??[]).map(c=>eligible.some(f=>f.turnId===c.turnId)?{turnId:c.turnId,status:c.status}:{turnId:c.turnId,status:report.coverage?.savedSubset&&c.status!=='Not enough evidence'?'Not retained':'Not enough evidence',reason:report.coverage?.savedSubset&&c.status!=='Not enough evidence'?'This answer was assessed in the original report; its excerpt is not retained in this saved subset.':/disput/i.test(clean(c.reason))?'Source disputed; dependent assessment was withdrawn.':/question.*unavailable/i.test(clean(c.reason))?'The original question is unavailable. This answer was not assessed.':/uncertain|interrupted|partial/i.test(clean(c.reason))?'The captured answer was incomplete or uncertain and was not assessed.':'No retained, assessable evidence is available.'}),...unknown.filter(u=>!(report.answerCoverage??[]).some(c=>c.turnId===u.turnId))];
 report.coverage={...report.coverage,assessed:eligible.length,eligible:Number.isInteger(report.coverage?.eligible)?report.coverage.eligible:eligible.length+unknown.length,omitted:(report.answerCoverage??[]).filter(c=>c.status==='Not enough evidence').length,...(report.coverage?.partial===true||unknown.length?{partial:true}:{})};
 // The unreferenced legacy summary/headline can contradict a correction or the
 // retained subset. Compose only from the current answer, not that old prose.
 // Main takeaway only. Evidence/technical reasoning belongs to the answer detail;
 // the distinct prospective action belongs to the closing suggestions.
 report.sessionSummary=primary?sentence(primary.reportDetail.observation):'';
 report.reportDisplay={version:2,headline:primary?{first:primary.heading,second:primary.status==='Supported'?'A point to retain.':'What to make clearer.'}:null,primaryTurnId:primary?.turnId??null,suggestions:tips};
 report.strengths=[];report.focusAreas=primary&&primary.correction?[{title:primary.heading,evidence:primary.excerpt,evidenceTurnIds:primary.sourceTurnIds??[primary.turnId],whatToImprove:primary.correction,tryNext:primary.correction,practicePrompt:primary.question}]:[];report.nextPractice=primary?.correction||'';
 if(!eligible.length){for(const s of Object.values(report.skillAssessment??{})){s.rating=null;s.evidenceTurnIds=[];s.evidence='Not assessed';s.nextStep='';}}
 return report;
}
