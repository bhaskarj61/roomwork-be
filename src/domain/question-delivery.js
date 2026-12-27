import {QUESTION_BANK} from './question-bank.js';
const stop=new Set('the a an in on to of for and or is are was were be do does did would could should how what when why which you your we it this that from with as one have has at if can then ask question'.split(' '));
const words=s=>new Set(String(s??'').toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>w.length>2&&!stop.has(w))??[]);
// Conservative confirmation, not semantic grading. Selected identity + completed
// playback + recognizable topic evidence are all required; uncertain paraphrases
// are omitted instead of fabricating history. No raw speech is persisted here.
export function confirmsQuestionDelivery(question,text){
 if(typeof text!=='string'||!text.trim()||text.length>3000||!question?.questionKey)return false;
 const bank=Object.values(QUESTION_BANK).flatMap(b=>[...b.fundamentals,...b.scenarios]);
 const chosen=bank.find(q=>q.questionKey===question.questionKey);if(!chosen)return false;
 const said=words(text),planned=words(chosen.prompt);
 const overlap=[...planned].filter(w=>said.has(w)).length;
 return overlap>=Math.min(3,Math.max(2,Math.ceil(planned.size*.25)));
}
