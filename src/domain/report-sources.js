import {reportOnlyExcluded} from './report-display-policy.js';
import {questionAssociations} from './question-association.js';
import {classifyConversationIntent} from './conversation-intent.js';
const controls=new Set(['thinking_pause','repeat','skip','topic_change','end','unclear','ack','decline','ambiguous']);
const contaminated=text=>/transcribe English speech in Latin script|technical vocabulary:.*React.*Redux.*JavaScript/i.test(text);
export function canonicalTranscript(entries){
 if(!Array.isArray(entries)||entries.length>100)throw Object.assign(new Error('The conversation is missing or too long to review.'),{statusCode:400});
 let total=0;return entries.flatMap((entry,index)=>{
  if(!entry||!['You','Alex'].includes(entry.speaker)||typeof entry.text!=='string')return[];
  if(entry.quality!==undefined&&!['reliable','uncertain','interrupted'].includes(entry.quality))throw Object.assign(new Error('Invalid transcript quality status.'),{statusCode:400});
  const text=entry.text.trim().slice(0,8000);total+=text.length;if(total>30000)throw Object.assign(new Error('This conversation is too long to review in one report.'),{statusCode:413});
  return text?[{id:`turn-${index+1}`,speaker:entry.speaker,text,...(entry.quality?{quality:entry.quality}:{})}]:[];
 });
}
export function answerSources(transcript){
 const questions=questionAssociations(transcript),excluded=transcript.filter(t=>t.speaker==='You'&&(t.quality==='interrupted'||t.quality==='uncertain'||contaminated(t.text)||controls.has(classifyConversationIntent(t.text).intent)||reportOnlyExcluded(t.text)));
 const sources=[],omitted=[];const normalized=v=>String(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 for(const t of transcript){if(t.speaker!=='You')continue;const q=questions.get(t.id);
  const echo=q&&normalized(q.text)===normalized(t.text);
  const badQuestion=q&&excluded.some(e=>e.text.length>12&&q.text.toLowerCase().includes(e.text.toLowerCase()));
  if(excluded.includes(t)||!q||badQuestion||echo){omitted.push({turnId:t.id,status:'Not enough evidence',reason:echo?'The capture repeats the delivered question; not assessed.':excluded.includes(t)?'Unconfirmed capture or interview control; not assessed.':badQuestion?'The question depends on excluded evidence.':'No verified delivered question was available.'});continue;}
  const last=sources.at(-1);if(last?.questionId===q.id){last.text+=' '+t.text;last.sourceTurnIds.push(t.id);}else sources.push({turnId:t.id,sourceTurnIds:[t.id],questionId:q.id,question:q.text,text:t.text});
 }
 return {sources,omitted};
}
export function reviewableTurns(transcript){const questions=questionAssociations(transcript);return transcript.filter(t=>t.speaker==='You'&&['uncertain','interrupted'].includes(t.quality)).map(t=>({id:t.id,text:t.text,question:questions.get(t.id)?.text??'',confirmable:t.quality==='uncertain'&&!contaminated(t.text)&&!controls.has(classifyConversationIntent(t.text).intent)&&!reportOnlyExcluded(t.text)}));}
export function applyReview(snapshot,decisions){
 if(!Array.isArray(decisions))throw Object.assign(new Error('Review choices are missing.'),{statusCode:400});const allowed=new Map(reviewableTurns(snapshot).map(t=>[t.id,t]));const seen=new Set();
 for(const d of decisions){if(!d||seen.has(d.id)||!allowed.has(d.id)||!['confirm','omit','edit'].includes(d.action)||d.action==='confirm'&&!allowed.get(d.id).confirmable)throw Object.assign(new Error('Transcript review choices are invalid or stale.'),{statusCode:409});seen.add(d.id);}
 return snapshot.map(t=>{const d=decisions.find(d=>d.id===t.id);return d?.action==='confirm'?{...t,quality:'reliable'}:t;});
}
