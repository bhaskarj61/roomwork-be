import {tokens,safeCandidate} from './adaptive-validation.js';
const correction=/\b(?:actually|correction|clarify|i mean|didn.t|did not|not mine|another team|only tested)\b/i;
const ownership=/\b(?:I|we)\b.{0,25}\b(?:implemented|built|designed|owned|wrote|tested)\b/i;
export function correctedClaims(entries,latest){
 if(!correction.test(latest.text))return {retracted:[],context:[],withdrawn:[]};
 const clauses=latest.text.split(/[.!?;]/).map(x=>x.trim());
 const withdrawalClauses=clauses.filter(c=>/\b(?:another|other|didn.t|did not|not mine)\b/i.test(c));
 const objectTokens=new Set(withdrawalClauses.flatMap(tokens).filter(t=>!['another','other','team','engineer','design','implement','own','built','test','only'].includes(t)));
 const retracted=[],context=[],withdrawn=[];
 for(const e of entries){if(e.id===latest.id||!ownership.test(e.text))continue;
  const claims=e.text.split(/(?<=[.!?])\s+|\s+but\s+/i);
  const remove=claims.filter(c=>ownership.test(c)&&tokens(c).some(w=>objectTokens.has(w)));
  if(!remove.length)continue;retracted.push(e.id);withdrawn.push({id:e.id,text:remove.map(c=>c.replace(/^.*?\b(?:implemented|built|designed|owned|wrote|tested)\s+/i,'').split(/\b(?:on|for|without|during|before|after)\b/i)[0]).join(' ')});
  // Preserve independently stated context, never revive the withdrawn action.
  const retained=claims.filter(c=>!remove.includes(c));
  for(const claim of remove){const m=claim.match(/\b(?:on|for|without|during|before|after)\s+[^.!?]+/i);if(m)retained.push(m[0]);}
  if(retained.length)context.push({id:e.id,text:safeCandidate(retained.join(' ')),kind:'context-only',ownershipWithdrawn:true});
 }
 return {retracted,context,withdrawn};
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
