/** Complete-utterance intent parser. No provider call and no keyword veto.
 * Only a whole request clause can control the interview. Everything else stays
 * candidate evidence, including technical uses of wait/skip/repeat/stop.
 */
export function normalizeUtterance(text) {
 return String(text).normalize('NFKC').toLowerCase().replace(/[’‘']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const grammar = [
 ['end', /^(?:(?:please|actually) )?(?:(?:can|could|would) (?:we|you) |i (?:want|would like) to |lets |let us )?(?:please )?(?:end|stop|finish) (?:the |this |my )?interview(?: now| please)?$/],
 ['repeat', /^(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:repeat(?: (?:the |this |that |your |last )?question)?|say (?:that|it)(?: question)? again)(?: please)?$/],
 ['skip', /^(?:please )?(?:(?:can|could) (?:we|you) |lets |let us )?(?:please )?skip(?: (?:the |this |that )?(?:question|one|topic))?(?: please)?$/],
 ['topic_change', /^(?:please )?(?:(?:can|could) we |lets |let us )?(?:change (?:the |this )?topic|move (?:on|to (?:a |another |the next )?topic)|try (?:a different|another) topic)(?: please)?$/],
 ['thinking_pause', /^(?:please )?(?:wait(?: a (?:moment|second))?|(?:wait )?let me think(?: (?:for )?a (?:moment|second|minute))?|give me (?:a |one )?(?:moment|minute|second)|im (?:still )?thinking|i am (?:still )?thinking|im not finished|i am not finished|not finished)(?: please)?$/],
 ['unknown', /^(?:i )?(?:dont know|do not know|have no idea|am not sure|im not sure|no idea)(?: (?:about )?(?:this|that)(?: one| question)?)?$/],
 ['unclear', /^(?:uh|um|hmm|mm|inaudible|unintelligible|unclear|no speech|silence)$/],
 ['ack', /^(?:yes|yeah|sure|ok|okay|please do|right|got it)$/],
 ['decline', /^no(?: lets stay here| let us stay here| stay here| please)?$/],
];
function request(clause){const v=normalizeUtterance(clause);return grammar.find(([,pattern])=>pattern.test(v))?.[0]??null;}
const filler=/^(?:actually|sorry|no|well|oh|thanks|thank you)$/;
export function classifyConversationIntent(text,{final=true}={}) {
 if(!final)return {intent:'pending',hasAnswer:false,pending:true};
 const value=normalizeUtterance(text);
 if(!value)return {intent:'unclear',hasAnswer:false};
 const whole=request(text);
 if(whole)return {intent:whole,hasAnswer:false};
 // Split only natural request boundaries. A command must consume its entire
 // clause: "stop processing events" is never "stop the interview".
 const clauses=String(text).split(/[,;.!?]+\s*|\s+(?:but|and then|then)\s+/i).map(s=>s.trim()).filter(Boolean);
 const controls=clauses.map((c,index)=>({index,intent:request(c),text:c}));
 const substantive=controls.filter(c=>!c.intent&&!filler.test(normalizeUtterance(c.text)));
 const explicit=controls.filter(c=>['end','repeat','skip','topic_change','thinking_pause'].includes(c.intent));
 const correction=/\b(?:actually|rather|i mean|correction|instead)\b/i.test(text);
 if(substantive.length){
  // An embedded request does not erase substantive statements. Only an explicit
  // stop remains terminal. Other mixed requests need confirmation first.
  if(explicit.some(c=>c.intent==='end'))return {intent:'end',hasAnswer:true};
  if(correction)return {intent:'self_correction',hasAnswer:true};
  if(explicit.length)return {intent:'ambiguous',hasAnswer:true,pending:true};
  // Short fragments that look like a truncated request are retained pending.
  if(/^(?:can (?:we|you)|could (?:we|you)|please (?:repeat|skip)|wait for|give me|lets change)$/.test(value))return {intent:'ambiguous',hasAnswer:true,pending:true};
  return {intent:'technical_answer',hasAnswer:true};
 }
 if(explicit.length)return {intent:explicit.at(-1).intent,hasAnswer:false};
 return {intent:'ambiguous',hasAnswer:true,pending:true};
}
