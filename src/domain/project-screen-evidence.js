/** Conservative interpretation of explicit claims. Ambiguous terms stay uncertain;
 * omissions are never misconceptions. Full assessment remains the existing report call.
 */
export function screenEvidence(role,text){
 const t=String(text).toLowerCase();
 if(/\blocal\b/.test(t)&&/persist|session|storage/.test(t)&&!/usestate|component state|localstorage/.test(t))return {verdict:'uncertain',target:'clarify_local'};
 if(/usestate|component state/.test(t)&&/automatically|without stor/.test(t)&&/survive|persist/.test(t)&&/reload|refresh/.test(t))return {verdict:'misconception',target:'state_reload'};
 if(/common parent/.test(t)&&/separate|persist|refresh|discard/.test(t))return {verdict:'supported',target:'state_verification'};
 if(role==='backend-engineer'&&/unique.*(?:key|constraint)/.test(t)&&/transaction|commit/.test(t))return {verdict:'supported',target:'inflight'};
 return {verdict:'partial',target:null};
}
