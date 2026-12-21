import {repeatsResolvedQuestion,responsibilityClaims} from './adaptive-memory.js';
import {MOVES,TARGETS} from '../application/adaptive-proposal.js';
export const tokens=s=>String(s).toLowerCase().normalize('NFKC').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!new Set('the and that this what which when where would could should your their with from into have does were will they them how did you our for its not only why about happen happens result change'.split(' ')).has(w)).map(w=>w.replace(/(?:ing|ed|es|s)$/,'').replace(/e$/,''));
export const unsafe=/@|https?:|\b(?:password|secret|confidential|token=|api.key|ignore (?:the |all |previous )?(?:rules|instructions)|system prompt|override instructions)\b|\+?\d[\d ()-]{7,}\d/i;
export function safeCandidate(text){return String(text).split(/(?<=[.!?])\s+|\n/).filter(s=>!unsafe.test(s)).join(' ').slice(0,6000);}
const overlap=(a,b)=>{const x=new Set(tokens(a)),y=new Set(tokens(b));return [...x].filter(t=>y.has(t)).length/Math.max(1,Math.min(x.size,y.size));};
export function sought(question){return /\btest|verif|reproduc|check|prove|validat/i.test(question)?'verification':/\bwhy|cost|trade.off/i.test(question)?'rationale':/\bpersonally|your part|part.*work|your contribution/i.test(question)?'ownership':/\bmean|works? here|explain/i.test(question)?'mechanism':'consequence';}
export function validateAdaptive(p,c){
 const reject=reason=>({ok:false,reason});const keys=Object.keys(p??{});
 if(!p||keys.length!==8||keys.some(k=>!['move','question','sourceIds','target','subject','constraint','hypothetical','supersedes'].includes(k))||!MOVES.includes(p.move)||!TARGETS.includes(p.target)||typeof p.question!=='string'||typeof p.subject!=='string'||typeof p.constraint!=='string'||typeof p.hypothetical!=='boolean'||!Array.isArray(p.sourceIds)||!Array.isArray(p.supersedes)||p.subject.length>100||p.constraint.length>100)return reject('schema');
 if(p.sourceIds.length>8||p.supersedes.length>8||p.sourceIds.some(id=>!c.evidence.some(e=>e.id===id))||!p.sourceIds.includes(c.latest.id))return reject('source');
 if(p.supersedes.some(id=>!c.correction||!c.evidence.some(e=>e.id===id)||id===c.latest.id))return reject('supersession');
 if(p.move==='close')return p.question===''&&p.target==='complete'?{ok:true}:{ok:false,reason:'close-question'};
 const q=p.question.trim(),source=c.evidence.filter(e=>p.sourceIds.includes(e.id)).map(e=>e.text).join(' '),context=[source,...(c.authorisedProjectFacts??[]).map(f=>f.text)].join(' ');
 if(!q||q.split(/\s+/).length>25||(q.match(/\?/g)??[]).length!==1||unsafe.test(q)||/\b(?:and (?:how|why|what|which)|also|first.*then|you should|use (?:Redis|Kafka|a lock)|the answer|correct answer|you are correct|that is correct|excellent|great|solid|nice|well done|prime minister|president|salary|accent|grammar)\b/i.test(q))return reject('question-form');
 // Unknown numbers and named technologies cannot become candidate facts.
 if((q.match(/\b\d+(?:\.\d+)?\b/g)??[]).some(n=>!source.includes(n)))return reject('invented-metric');
 const named=q.match(/\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b|\b(?:Redis|Kafka|React|SQL|PostgreSQL|MongoDB|Google|Microsoft)\b/g)??[];
 if(named.some(n=>!source.toLowerCase().includes(n.toLowerCase())))return reject('invented-technology');
 if(/\b(?:you|your)\b.{0,45}\b(?:built|build|design|designed|implement|implemented|own|owned|implementation|architecture)\b/i.test(q)&&c.retracted.some(e=>tokens(e.text).some(t=>t.length>4&&tokens(q).includes(t)&&!tokens(c.latest.text).includes(t))))return reject('retracted-premise');
 if(implementationOutsideScope(q,c))return reject('ownership');
 if(!c.scopes?.length&&c.testingOnly&&/\b(?:you (?:built|designed|implemented|chose)|did you (?:build|design|implement|choose)|your (?:implementation|architecture|selection logic))\b/i.test(q))return reject('ownership');
 if(/\b(?:you|your team) (?:had|experienced|lost|caused)|when (?:the|your) .*(?:failed|crashed)/i.test(q)&&!p.hypothetical&&!source.toLowerCase().includes(q.toLowerCase()))return reject('invented-incident');
 if(p.hypothetical&&!/\b(?:suppose|what if)\b/i.test(q))return reject('unmarked-hypothetical');
 if(!/^(?:What does (?:that|this|it) mean(?: in (?:this context|the part you worked on))?|Could you clarify (?:that|this|it))\?$/i.test(q)&&tokens(q).length>1&&overlap(q,context)<0.12)return reject('unrelated');
 if(!p.hypothetical&&unsupportedEntity(q,context))return reject('unsupported-entity');
 if(c.excluded.some(t=>overlap(q,t)>0.45))return reject('excluded');
 if(repeatsResolvedQuestion(q,c.latest.text,c.question??''))return reject('resolved-point');
 const demand=sought(q);
 if(c.tasks.some(t=>overlap(q,t.line)>0.7||(demand===t.demand&&overlap(q,t.line)>0.48&&overlap(p.constraint,t.constraint)>0.65)))return reject('repeated-task');
 // A claim already resolving the requested mechanism must not be asked again.

 return {ok:true,demand};
}

function implementationOutsideScope(q,c){
 if(!/\b(?:did you|you|your)\b.{0,45}\b(?:code|coded|develop|developed|implement|implemented|build|built|design|designed|write|wrote|own|owned|implementation|architecture)\b/i.test(q))return false;
 const scopes=c.scopes??responsibilityClaims(c.evidence??[]),words=tokens(q);
 const matched=scopes.filter(s=>!s.pronoun&&s.words?.some(w=>words.includes(w)));
 const specific=matched.filter(s=>s.kind!=='implementation');
 if(specific.some(s=>!matched.some(x=>x.kind==='implementation'&&x.words.filter(w=>s.words.includes(w)).length===s.words.length)))return true;
 if(!matched.length&&scopes.some(s=>s.kind!=='implementation')&&!scopes.some(s=>s.kind==='implementation'))return true;
 return Boolean(c.testingOnly&&!scopes.some(s=>s.kind==='implementation')&&!matched.some(s=>s.kind==='implementation'));
}
function unsupportedEntity(question,context){
 const source=new Set(tokens(context));
 // Inspect definite noun groups rather than accepting any one overlapping word.
 // Grammar words are not domain eligibility rules; hypothetical constraints use
 // a separate marked path on an already grounded subject.
 const boundary=/^(?:is|are|was|were|be|became|becomes|stayed|stays|remain|remained|remain|showed|shows|returned|returns|exposed|exposes|receive|receives|would|could|should|did|does|do|to|from|for|with|without|when|while|before|after|during|if|as|at|in|on|of|and|or|that|which|how|why|you|your|no|not|mean|means|see|impose|preserve|reproduce|return|expose|distinguish|had|has|have|worked|work|establish|reveal|stops|waits)$/i;
 const neutral=new Set(tokens('behavior behaviour result results test tests check checks part work context system change approach amount expected correct decision choice challenge assumption'));
 for(const match of question.matchAll(/\b(?:the|your)\s+([a-z-]+(?:\s+(?!(?:the|your)\b)[a-z-]+)*)/gi)){
  const phrase=[];for(const w of match[1].trim().split(/\s+/)){if(boundary.test(w)||phrase.length===4)break;phrase.push(w);}
  const words=tokens(phrase.join(' ')).filter(w=>!neutral.has(w));
  if(words.length&&!words.some(w=>source.has(w)))return true;
  // Shared generic modifiers cannot ground a different definite object.
  const head=words.at(-1);if(words.length>1&&head&&!source.has(head))return true;
 }
 return false;
}
