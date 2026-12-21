import {projectTopic} from '../domain/project-preparation-content.js';
const levels=['early','mid','senior'];
export function preparedProjectOpening(project,level){
 if(!project)return null;const topic=projectTopic(project.topic);
 return project.mode==='fictional'?topic?.q[levels.indexOf(level)]:topic?.open;
}
// This bounded first probe supplements, rather than replaces, the Phase 1A
// command/state controller. Candidate speech wins over prepared reference text.
export function preparedProjectProbe(project,level,text,used){
 const t=projectTopic(project.topic);let line,target;
 // Attribute actions to the speaker, not their team. Building testing tools
 // establishes a testing contribution, not ownership of the feature under test.
 const contributions=[...text.matchAll(/\bI\s+(?:(?:personally|only|just)\s+)?(owned|built|implemented|designed|connected|handled|tested|wrote)\s+([^.!?;]+)/gi)];
 const isTesting=([,verb,object])=>verb.toLowerCase()==='tested'||/^(?:(?:the|a|an|its|our|integration|unit|end.to.end)\s+)*(?:test|tests|testing|harness)\b/i.test(object);
 const testsOnly=contributions.some(isTesting)&&!contributions.some(c=>!isTesting(c));
 const correction=/\b(?:didn.t|did not|never|not my|wasn.t|was not)\b/i.test(text);
 if(correction&&!testsOnly)return null;
 if(testsOnly){line=t?.test??'What did you expect to happen in that test?';target='verification';}
 else if(!/\bI\b.{0,65}\b(?:owned|built|implemented|designed|connected|handled|worked|used|skip|tag|save|ask|enforced)|\b(?:we|the browser)\b.{0,70}(?:scoped|enforced|saves|asks)/i.test(text)){
  line='What was one change you personally made on this project?';target='contribution';
 }else if(!t){line='How did you verify that your change worked?';target='verification';}
 else {
  const complete={widget:/optional/i.test(text)&&/required/i.test(text)&&/block|stop/i.test(text),search:/request.*(?:ID|identifier)|latest.*(?:input|request)|only.*latest/i.test(text),order:/unique|uniqueness/i.test(text)&&/transaction/i.test(text),queue:/stable.*(?:ID|identifier)|deduplicat/i.test(text),tracking:/key/i.test(text)&&/status/i.test(text)&&/refresh/i.test(text),upload:/confirmed.*part|missing.*part/i.test(text)}[t.key];
  target=complete?'verification':'consequence';line=complete?t.test:t.q[levels.indexOf(level)];
 }
 const key=`prepared:${project.topic}:${target}`;
 if(used.has(key)){
  if(t&&target==='consequence'&&!used.has(`prepared:${project.topic}:verification`)){line=t.test;target='verification';}
  else return null;
 }
 return {key:`prepared:${project.topic}:${target}`,decision:project.topic,constraint:target,target,line};
}
