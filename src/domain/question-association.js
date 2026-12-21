// Only delivered substantive interviewer turns establish an answer's question.
// Pause/connection/control chatter and interrupted fragments never replace it.
export function questionAssociations(transcript=[]){
 let active=null;const pairs=new Map();
 for(let i=0;i<transcript.length;i++){
  const turn=transcript[i],text=String(turn.text??'').trim(),id=turn.id??`turn-${i+1}`;
  if(turn.speaker==='Alex'){
   if(turn.quality==='interrupted'||/…$|\.\.\.$/.test(text))continue;
   const chatter=/^(?:take your time|no rush|let me know|can you hear me|are you (?:still )?there|could you (?:please )?repeat (?:that|your answer)|(?:the )?connection (?:is |has been )?restored|welcome back|(?:could|can) you (?:please )?(?:clarify (?:that|your answer)|repeat (?:that|your answer|the question))|what do you mean)[.!?\s]*$/i.test(text);
   const candidateQuestion=/\?/.test(text)||/^(?:please )?(?:tell me|walk me|describe|explain|pick|choose|talk me)\b/i.test(text);
   if(!chatter&&candidateQuestion)active={id,text};
  }else if(turn.speaker==='You'&&active)pairs.set(id,active);
 }
 return pairs;
}
