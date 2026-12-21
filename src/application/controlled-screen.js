import {preparedProjectProbe, preparedProjectOpening} from './project-preparation-probe.js';
import {screenEvidence} from '../domain/project-screen-evidence.js';
import {randomUUID} from 'node:crypto';
import {ProjectScreenState} from './project-screen-state.js';
import {projectScreenFeedback} from './project-screen-feedback.js';
import {SCREEN_OPENERS,SCREEN_ALTERNATES,screenTasks,mapScreenLevel} from '../domain/project-screen-content.js';
const error=(s,statusCode=409)=>Object.assign(new Error(s),{statusCode});
export class ControlledScreen {
 constructor(session,{now=Date.now}={}) {
  const level=mapScreenLevel(session.level);if(!level||!SCREEN_OPENERS[session.role])throw error('Choose your role and experience.',400);
  this.session=session;this.now=now;this.level=level;this.topic='project';this.used=new Set();this.decisions=new Map();this.offers=new Map();this.observations=[];this.questions=new Map();this.disputed=new Set();this.finished=false;this.started=false;this.settled=false;this.unclearCount=0;
 }
 activate(owner){if(owner!==this.session.userId)throw error('Interview not found.',404);if(!this.started){this.state=new ProjectScreenState({sessionId:this.session.id,owner,role:this.session.role,level:this.level,deadline:this.now()+this.session.maxDurationSeconds*1000,now:this.now});this.started=true;}return this.snapshot();}
 check(owner){if(owner!==this.session.userId)throw error('Interview not found.',404);if(!this.started)throw error('Connect to the interview first.');}
 snapshot(){return {sessionId:this.session.id,role:this.session.role,level:this.level,revision:this.state?.version??0,remainingSeconds:this.state?.remaining()??this.session.maxDurationSeconds,complete:this.finished,approval:this.current??null};}
 choose(owner,task,action='probe',inputId=null){
  const id=randomUUID(),version=this.state.version;
  const approved=this.state.authorize(owner,{...task,id,version,inputId});if(!approved)return this.switch(owner);
  this.used.add(task.key);this.questions.set(id,task);
  this.current={sessionId:this.session.id,inputId,questionId:id,revision:version,action,text:approved.line,deliveryId:randomUUID()};return {...this.snapshot(),approval:this.current,action,verdict:this.lastInterpretation?.verdict,endorse:false};
 }
 switch(owner){
  const next=SCREEN_ALTERNATES[this.session.role].find(([topic])=>!this.used.has(`alternate:${topic}`)&&topic!==this.topic);
  if(!next)return this.end(owner);
  this.topic=next[0];this.used.add(`alternate:${this.topic}`);
  return this.choose(owner,{key:`alternate:${this.topic}`,role:this.session.role,topic:this.topic,decision:this.topic,constraint:'initial',target:'diagnosis',line:next[1]},'switch');
 }
 end(owner){this.check(owner);this.state.close(owner);this.finished=true;this.offers.clear();return {...this.snapshot(),approval:null,action:'close'};}
 open(owner){this.check(owner);if(this.current)return {...this.snapshot(),approval:null};return this.choose(owner,{key:'opening',role:this.session.role,topic:'project',decision:'contribution',constraint:'initial',target:'ownership',line:preparedProjectOpening(this.session.preparedProject,this.level)??SCREEN_OPENERS[this.session.role]},'opening');}
 turn(owner,input){
  this.check(owner);if(input.final===false)return {...this.snapshot(),approval:null,action:'pending'};if(this.finished)return {action:'ignore',approval:null,...this.snapshot(),complete:true};
  if(typeof input.itemId!=='string'||input.itemId.length>200||typeof input.text!=='string'||input.text.length>12000)throw error('Invalid interview input.',400);
  if(this.decisions.has(input.itemId)){const prior=this.decisions.get(input.itemId);if(prior.text!==input.text){this.disputed.add(input.itemId);this.state.dispute(owner,input.itemId);}return {...this.snapshot(),approval:null,action:prior.text===input.text?'ignore':'reconcile'};}
  const decision=this.state.commit(owner,{itemId:input.itemId,text:input.text,parentQuestionId:input.questionId,version:input.revision,final:input.final});
  if(['ignore','reconcile'].includes(decision.action))return {...this.snapshot(),approval:null,action:decision.action};
  this.decisions.set(input.itemId,{text:input.text,questionId:input.questionId});this.offers.clear();
  if(['close','end'].includes(decision.action))return decision.action==='end'?{...this.snapshot(),approval:null,action:'end'}:this.end(owner);
  if(decision.action==='wait')return {...this.snapshot(),approval:null,action:'wait'};
  if(decision.action==='switch')return this.switch(owner);
  if(decision.action==='repeat')return this.repeat(owner);
  if(decision.action==='application'){const task=screenTasks(this.session.role,this.level,this.topic).find(t=>t.target==='state_application'&&!this.used.has(t.key));return task?this.choose(owner,task,'probe',input.itemId):this.switch(owner);}
  if(decision.action==='unclear'){if(this.unclearCount++)return this.switch(owner);return this.controlLine(owner,'I missed that. Could you say it again?','clarify',null);}
  if(decision.line)return this.controlLine(owner,decision.line,decision.action,input.itemId);
  const text=input.text;
  if(this.session.preparedProject&&!this.projectProbeFinished&&this.topic==='project'){
    const probe=preparedProjectProbe(this.session.preparedProject,this.level,text,this.used);
    if(probe){return this.choose(owner,{...probe,role:this.session.role,topic:'project'},'probe',input.itemId);}
    this.projectProbeFinished=true;
    return this.switch(owner);
  }
  const interpretation=screenEvidence(this.session.role,input.text);this.lastInterpretation=interpretation;const tasks=screenTasks(this.session.role,this.level,this.topic);let target;
  if(/\blocal\b/i.test(text)&&/persist|storage|session/i.test(text)&&!/useState|component state|localStorage/i.test(text)){if(this.clarifiedLocal)return this.switch(owner);this.clarifiedLocal=true;this.disputed.add(input.itemId);this.state.dispute(owner,input.itemId);return this.controlLine(owner,'By local, do you mean React component state or browser storage?','clarify',null);}
  if(/\buseState\b/i.test(text)&&/surviv|persist/i.test(text)&&/reload/i.test(text))target='state_reload';
  else if(/common parent|separate persistence|temporary filter/i.test(text))target='state_verification';
  else if(/another team|other team/i.test(text)&&this.session.role==='fullstack-engineer')target='contract';
  else if(/\bUI\b.*\bAPI\b|upload/i.test(text)&&this.session.role==='fullstack-engineer')target='upload';
  else if(/in memory|in-memory|lock.*server/i.test(text)&&this.session.role==='backend-engineer')target='coordination';
  else if(/unique.*(?:key|constraint)|transaction/i.test(text)&&this.session.role==='backend-engineer')target=this.level==='mid'?'verification':'inflight';
  else if(/cache/i.test(text)&&this.session.role==='backend-engineer')target='cache_tradeoff';
  else if(/query/i.test(text)&&this.session.role==='backend-engineer')target='query_diagnosis';
  else if(this.session.role==='fullstack-engineer'&&/\b(?:retry|resubmit|resend|again)\b/i.test(text)&&/\b(?:form|request|submission|post)\b/i.test(text))target=this.questions.get(input.questionId)?.target==='failure'?'resubmission':'identity';
  else if(/timeout|times out|payment failed/i.test(text))target=this.session.role==='frontend-engineer'?'visible_timeout':this.session.role==='fullstack-engineer'?'identity':'failure';
  else if(/\bsearch\b/i.test(text)&&this.level==='early'&&this.session.role==='frontend-engineer')target='interaction';
  else if(/mandatory|consent|optional.*required|required.*step|accessible.*message.*keyboard/i.test(text))target='verification';
  else if(/placeholder/i.test(text)&&this.session.role==='frontend-engineer')target='recovery';
  else if(/hide it.*page|skip.*widget|hide.*widget|rest.*page/i.test(text)&&this.session.role==='frontend-engineer')target='required';
  else if(/return.*saved.*order|return.*order.*ID/i.test(text)&&this.session.role==='backend-engineer')target='verification';
  else if(/unknown status|request identifier|request ID.*(?:key|refresh)|same key.*refresh/i.test(text)&&this.session.role==='fullstack-engineer')target='verification';
  else if(/skip.*widget|hide.*widget|rest.*page/i.test(text))target='required';
  else if(this.session.role==='frontend-engineer'&&/widget|config.*driven|config engine/i.test(text))target=/\bI\b.*(?:owned|built|implemented|chose|designed)/i.test(text)?'failure':'ownership';
  else if(/\bI\b.*(?:owned|built|implemented|chose|designed|added|optimized)/i.test(text))target=this.session.role==='frontend-engineer'?'generic_failure':'failure';
  else if(/components.*need|close.*consumers/i.test(text))target='state_application';
  else target=this.topic==='project'?'generic_ownership':tasks[0]?.target;
  if(interpretation.verdict==='uncertain'){this.disputed.add(input.itemId);this.state.dispute(owner,input.itemId);}
  const task=tasks.find(t=>t.target===target&&!this.used.has(t.key));
  if(task)return this.choose(owner,task,'probe',input.itemId);
  // At most one proposal, chosen from unused reviewed tasks. No free-text draft
  // can approve itself or create a new semantic task through a model tag.
  const options=tasks.filter(t=>!this.used.has(t.key)&&t.target!=='ownership');
  if(!options.length)return this.switch(owner);
  const ticket=randomUUID();this.offers.set(ticket,{inputId:input.itemId,version:this.state.version,options});
  return {...this.snapshot(),approval:null,action:'proposal',ticket,options:options.map(t=>({key:t.key,line:t.line}))};
 }
 controlLine(owner,line,action,inputId){return this.choose(owner,{key:`control:${inputId}`,role:this.session.role,topic:this.topic,decision:'control',constraint:inputId??`control-${this.state.version}`,target:action,line},action,inputId);}
 proposal(owner,{ticket,key,text}){this.check(owner);const pending=this.offers.get(ticket);this.offers.delete(ticket);if(!pending||pending.version!==this.state.version||this.finished)return {...this.snapshot(),approval:null,action:'ignore'};const task=pending.options.find(t=>t.key===key&&t.line===text)??pending.options[0];return task?this.choose(owner,task,'probe',pending.inputId):this.switch(owner);}
 tick(owner){this.check(owner);if(this.state.remaining()===0||(this.state.remaining()<15&&!this.answerActive))return this.end(owner);return this.snapshot();}
 repeat(owner){this.check(owner);if(!this.current||this.finished||this.state.remaining()<15)return this.end(owner);this.current={...this.current,revision:this.state.version,deliveryId:randomUUID(),action:'repeat'};return {...this.snapshot(),action:'repeat'};}
 claim(owner,{deliveryId,revision}){this.check(owner);if(this.finished||this.state.remaining()===0||revision!==this.state.version||deliveryId!==this.current?.deliveryId||this.claimed===deliveryId)return {approved:false};this.claimed=deliveryId;return {approved:true,...this.current};}
 delivered(owner,{questionId,revision}){this.check(owner);return {delivered:this.state.delivered(owner,questionId,revision)};}
 interrupt(owner){this.check(owner);if(this.current)this.state.interrupt(owner,this.current.questionId);this.offers.clear();this.current=this.current?{...this.current,interrupted:true,revision:this.state.version}:null;return {...this.snapshot(),approval:null};}
 dispute(owner,{inputId,confirm=false,correction=''}){this.check(owner);const result=this.state.dispute(owner,inputId,{confirm,correction});if(result.eligible)this.disputed.delete(inputId);else this.disputed.add(inputId);return result;}
 evidence(owner){this.check(owner);return this.state.evidence(owner).filter(e=>!this.disputed.has(e.id));}
 feedback(owner,observations=this.observations){return projectScreenFeedback({role:this.session.role,level:this.level,evidence:this.evidence(owner).map(e=>({...e,author:'candidate'})),observations,excludedIds:[...this.disputed]});}
}
