import {tokens,safeCandidate} from './adaptive-validation.js';
const workVerb='implemented|built|build|designed|developed|coded|wrote|owned|tested|checked|verified';
const implementation=/^(?:implemented|built|build|designed|developed|coded|wrote|owned)$/i;
const pronoun=/^(?:it|that|this|them|the same (?:part|feature|thing))$/i;
export function responsibilityClaims(entries){
 const claims=[];
 for(const e of entries){
  const clauses=e.text.replace(/[’]/g,"'").replace(/\band\s+(?=(?:(?:I|we)\s+)?(?:only |just )?(?:implemented|built|designed|developed|coded|wrote|owned|tested|checked|verified)\b)/gi,'. I ').split(/[.!?;]/);
  for(const clause of clauses){const re=new RegExp('\\b(I|we|another team|other team|another engineer)\\s+(?:(?:did not|didn.t)\\s+)?(?:(?:only|just|also|personally)\\s+)?('+workVerb+')\\s+(.+)','i');const m=clause.match(re);if(!m)continue;
   const contrast=m[3].match(/,?\s+not\s+(?:the |a |an )?(.+)$/i);
   if(contrast)claims.push({sourceId:e.id,object:contrast[1],words:tokens(contrast[1]),pronoun:pronoun.test(contrast[1]),kind:'notImplementation',text:clause.trim()});
   let object=m[3].split(/,?\s+not\s+/i)[0].replace(/^(?:the|a|an)\s+/i,'').split(/\b(?:on|for|without|during|before|after|because|so that)\b/i)[0].trim();
   if(!object)continue;
   const team=!/^(?:i|we)$/i.test(m[1]),negative=/\bdid(?: not|n.t)\b/i.test(clause);
   claims.push({sourceId:e.id,object,words:tokens(object),pronoun:pronoun.test(object),kind:team||negative?'notImplementation':implementation.test(m[2])?'implementation':'testing',text:clause.trim()});
  }
 }
 return claims;
}
export function correctedClaims(entries,latest){
 const prior=responsibilityClaims(entries.filter(e=>e.id!==latest.id)),current=responsibilityClaims([latest]);
 const explicit=/\b(?:actually|correction|clarify|i mean|didn.t|did not|not mine|another team|only tested)\b/i.test(latest.text);
 if(!explicit)return {retracted:[],context:[],withdrawn:[],ambiguous:[]};
 const previous=prior.filter(c=>c.kind==='implementation'),limits=current.filter(c=>c.kind!=='implementation');
 const objects=[...new Map(previous.map(c=>[c.words.join(' '),c])).values()];
 const retracted=new Set(),ambiguous=new Set(),withdrawn=[];
 for(const limit of limits){
  const matches=limit.pronoun?(objects.length===1?objects:[]):previous.filter(c=>c.words.length&&c.words.some(w=>limit.words.includes(w)));
  if(limit.pronoun&&objects.length>1){objects.forEach(c=>ambiguous.add(c.sourceId));continue;}
  for(const c of matches){retracted.add(c.sourceId);withdrawn.push({id:c.sourceId,text:c.object});}
 }
 const context=[];
 for(const id of retracted){const e=entries.find(e=>e.id===id);const retained=e.text.split(/(?<=[.!?])\s+|\s+but\s+/i).filter(clause=>!responsibilityClaims([{id,text:clause}]).some(c=>c.kind==='implementation'&&withdrawn.some(w=>w.id===id&&w.text===c.object)));
  for(const c of prior.filter(c=>c.sourceId===id&&c.kind==='implementation')){const m=c.text.match(/\b(?:on|for|without|during|before|after)\s+[^.!?]+/i);if(m)retained.push(m[0]);}
  if(retained.length)context.push({id,text:safeCandidate(retained.join(' ')),kind:'context-only',ownershipWithdrawn:true});
 }
 return {retracted:[...retracted],context,withdrawn,ambiguous:[...ambiguous]};
}
export function groupedReportEvidence(entries){
 const result=[];
 for(const e of entries){const prior=result.at(-1);if(prior?.parentQuestionId===e.parentQuestionId){prior.text+='\n'+e.text;prior.segmentIds.push(e.id);prior.id=e.id;}else result.push({...e,segmentIds:[e.id]});}
 return result;
}
// A modest relation extractor detects explicit facts, not arbitrary correctness.
// It is domain-independent and deliberately leaves uncertain meaning unresolved.
export function resolvedRelations(text){
 return [...String(text).matchAll(/\b(?:returns?|returned|exposes?|exposed|distinguishes?|distinguished|contains?|contained|shows?|showed)\s+([^.!?;]+)/gi)].filter(m=>! /^(?:(?:the|local|storage|system|some|relevant)\s+)*(?:errors?|results?|data|information|details)\s*$/i.test(m[1])).map(m=>({relation:m[0].split(/\s+/)[0],value:m[1],words:tokens(m[1])}));
}
export function repeatsResolvedQuestion(question,latest,previousQuestion){
 const words=tokens(question);const relationQuestion=/\b(?:what|which)\b.{0,45}\b(?:receiv|return|expos|distinguish|contain|show|result|information)/i.test(question);
 if(!relationQuestion||/\b(?:verify|check|test|cost|trade.off)\b/i.test(question))return false;
 const facts=resolvedRelations(latest);
 return facts.some(f=>f.words.length>=2&&f.words.filter(w=>words.includes(w)).length>=Math.min(2,f.words.length))||facts.length>0&&/\b(?:what|which)\b.{0,45}\b(?:receiv|return|expos|distinguish|information)/i.test(previousQuestion);
}
