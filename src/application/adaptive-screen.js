import {describesProject} from './open-project-preparation.js';
import {correctedClaims,responsibilityClaims,groupedReportEvidence} from '../domain/adaptive-memory.js';
import {projectScreenFeedback} from './project-screen-feedback.js';
import {ControlledScreen} from './controlled-screen.js';
import {proposeAdaptive} from './adaptive-proposal.js';
import {safeCandidate,validateAdaptive,tokens,sought} from '../domain/adaptive-validation.js';
import {classifyConversationIntent} from '../domain/conversation-intent.js';
const correction=/\b(?:actually|correction|clarify|i mean|didn.t|did not|not mine|another team|only tested|previous version|no longer)\b/i;
const fail=(s,statusCode=409)=>Object.assign(new Error(s),{statusCode});
export class AdaptiveScreen extends ControlledScreen {
 constructor(session,{provider=proposeAdaptive,apiKey,model,timeoutMs=3500,...options}={}){super(session,options);Object.assign(this,{provider,apiKey,model,timeoutMs});this.taskLog=[];this.retracted=new Set();this.contextOnly=new Map();this.withdrawn=new Map();this.excludedThreads=[];this.epoch=0;this.calls=0;this.trace=[];this.fallbacks=new Set();this.pointCounts=new Map();this.playbacks=new Map();this.audioInputs=new Map();}
 snapshot(){return {...super.snapshot(),phase1C:true,contextSharing:Boolean(this.session.preparedProject?.followupConsent&&!this.projectContextWithdrawn)};}
 withdrawSharing(owner){this.check(owner);this.cancelPending('sharing-withdrawn');this.state.interrupt(owner,this.current?.questionId);this.claimed=null;this.projectContextWithdrawn=true;this.session.preparedProject=Object.freeze({...this.session.preparedProject,followupConsent:false});return this.controlLine(owner,'Which part of your work would you like to explain?','clarify',null);}
 reportEvidence(owner){const groups=groupedReportEvidence(this.evidence(owner));this.reportGroups??=new Map();for(const g of groups)this.reportGroups.set(g.id,g);return groups;}
 feedback(owner,observations=this.observations){return projectScreenFeedback({role:this.session.role,level:this.level,evidence:this.reportEvidence(owner).map(e=>({...e,author:'candidate'})),observations,excludedIds:[...this.disputed]});}
 open(owner){this.check(owner);if(this.current||this.finished)return {...this.snapshot(),approval:null};return this.controlLine(owner,this.session.preparedProject?.mode==='fictional'?'Which part of this fictional scenario would you like to explore?':this.openingLine(),'opening',null);}
 openingLine(){const p=this.session.preparedProject;if(!p?.followupConsent||this.projectContextWithdrawn)return 'Which project would you like to walk me through?';const title=String(p.title??'').replace(/[^\p{L}\p{N} '-]/gu,' ').trim();if(!describesProject(p.description))return 'Which project would you like to walk me through?';const words=title.split(/\s+/);return title&&words.length<=6&&!/\b(?:i|we|ignore|instructions|prompt)\b/i.test(title)?`On ${title}, what did you work on?`:'Which project would you like to walk me through?';}
 playback(owner,input){this.check(owner);const {attemptId,questionId,revision,outcome}=input;const allowed=['queued','started','ended','interrupted','errored','timed-out'];if(typeof attemptId!=='string'||attemptId.length>200||!allowed.includes(outcome))throw fail('Invalid playback event.',400);let p=this.playbacks.get(attemptId);if(!p){if(outcome!=='queued'||questionId!==this.current?.questionId||revision!==this.state.version||this.finished)return {accepted:false};p={questionId,revision,outcome};this.playbacks.set(attemptId,p);}else{if(p.questionId!==questionId||p.revision!==revision||['ended','interrupted','errored','timed-out'].includes(p.outcome))return {accepted:false};p.outcome=outcome;}return {accepted:true};}
 audioStart(owner,input){this.check(owner);const {itemId,inputWindowId,questionId,revision}=input;if(typeof itemId!=='string'||itemId.length>200||typeof inputWindowId!=='string'||inputWindowId.length>200)return {...this.snapshot(),inputAccepted:false};const previous=this.audioInputs.get(itemId);if(previous)return {...this.snapshot(),inputAccepted:previous.questionId===questionId&&previous.inputWindowId===inputWindowId};const active=[...this.playbacks.values()].some(p=>['queued','started'].includes(p.outcome));if(active||this.finished||this.state.remaining()===0||questionId!==this.current?.questionId||revision!==this.state.version&&!this.inflight)return {...this.snapshot(),inputAccepted:false};if(this.inflight){this.interrupt(owner);}this.answerActive=true;this.audioInputs.set(itemId,{questionId,revision:this.state.version,inputWindowId});return {...this.snapshot(),inputAccepted:true};}
 validAudio(input){const p=input.provenance;if(!p||p.source==='typed')return true;if(p.source==='confirmed-audio')return p.confirmed===true&&input.questionId===this.current?.questionId;if(p.source!=='audio'||p.confirmed!==true)return false;const origin=this.audioInputs.get(input.itemId);if(!origin||origin.questionId!==input.questionId||origin.inputWindowId!==p.inputWindowId||origin.revision!==input.revision)return false;const q=this.questions.get(input.questionId)?.line??'';const norm=t=>String(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();const a=norm(input.text),b=norm(q);return Boolean(a)&&!(a===b||(a.split(' ').length>=3&&b.includes(a)));}
 cancelPending(reason='cancelled'){this.epoch++;this.inflight?.abort.abort(reason);this.inflight=null;}
 end(owner){this.cancelPending('end');return super.end(owner);}
 interrupt(owner){this.cancelPending('interrupt');return super.interrupt(owner);}
 repeat(owner){this.cancelPending('repeat');return super.repeat(owner);}
 switch(owner){this.cancelPending('switch');if(this.current)this.excludedThreads.push(this.current.text);this.pointCounts.clear();this.fallbacks.clear();return super.switch(owner);}
 dispute(owner,input){this.cancelPending('dispute');const group=this.reportGroups?.get(input.inputId);if(!group||group.segmentIds.length<2)return super.dispute(owner,input);const confirm=input.confirm===true&&(!input.correction||input.correction===group.text);const results=group.segmentIds.map(inputId=>super.dispute(owner,{inputId,confirm}));return {eligible:results.every(r=>r.eligible),original:group.text,correction:input.correction&&input.correction!==group.text?input.correction:''};}
 evidence(owner){return super.evidence(owner).filter(e=>!this.retracted.has(e.id)).map(e=>({...e,text:safeCandidate(e.text)})).filter(e=>e.text.trim());}
 async turn(owner,input){
  this.check(owner);
  if(input.final===false)return {...this.snapshot(),approval:null,action:'pending'};
  if(this.finished)return {...this.snapshot(),approval:null,action:'ignore'};
  if(typeof input.itemId!=='string'||input.itemId.length>200||typeof input.text!=='string'||input.text.length>12000)throw fail('Invalid interview input.',400);
  if(!this.validAudio(input))return {...this.snapshot(),approval:null,action:'capture-recovery',inputAccepted:false};
  const identityCorrection=/\b(?:that(?:['’]s| is)|it(?:['’]s| is)|this is)\s+(?:just\s+)?(?:my|me)\s+(?:name|surname)|\bmy name\b.{0,35}\b(?:not|isn.t|is not)\b.{0,20}\bproject\b/i.test(input.text);
  if(identityCorrection&&input.questionId===this.current?.questionId&&input.revision===this.state.version){
   if(this.decisions.has(input.itemId))return {...this.snapshot(),approval:null,action:'ignore'};
   this.cancelPending('identity-correction');this.projectContextWithdrawn=true;this.invalidQuestions??=new Set();this.invalidQuestions.add(input.questionId);this.taskLog=[];this.fallbacks.clear();
   this.state.interrupt(owner,input.questionId);this.decisions.set(input.itemId,{text:input.text,questionId:input.questionId});
   // A replacement is elicited neutrally without making the correction assessable.
   const replacement=input.text.match(/\b(?:the project is|our project is|instead discuss|let.s discuss)\s+(.+)/i)?.[1];
   if(replacement&&describesProject(replacement)){this.replacementProject=replacement;return this.controlLine(owner,'Sorry, I got that wrong. What part of that project was yours?','clarify',null);}
   return this.controlLine(owner,'Sorry, I got that wrong. Which project should we discuss?','clarify',null);
  }
  const old=this.decisions.get(input.itemId);
  if(old){if(old.text!==input.text){this.cancelPending('changed-final');this.disputed.add(input.itemId);this.state.dispute(owner,input.itemId);}return old.text===input.text&&this.inflight?.id===input.itemId?this.inflight.promise:{...this.snapshot(),approval:null,action:old.text===input.text?'ignore':'reconcile'};}
  const acknowledgement=/^(?:please continue|go ahead|i.?m ready|i am ready|ready)[.! ]*$/i.test(input.text.trim());
  const d=this.state.commit(owner,{...input,text:acknowledgement?'Yes':input.text,parentQuestionId:input.questionId,version:input.revision});
  if(['ignore','reconcile'].includes(d.action))return {...this.snapshot(),approval:null,action:d.action};
  this.cancelPending('new-final');this.decisions.set(input.itemId,{text:input.text,questionId:input.questionId});this.offers.clear();
  if(['close','end'].includes(d.action))return d.action==='end'?{...this.snapshot(),approval:null,action:'end'}:this.end(owner);
  if(d.intent==='ack'){this.current={...this.current,revision:this.state.version};return {...this.snapshot(),approval:null,action:'wait'};}
  if(d.action==='wait')return {...this.snapshot(),approval:null,action:'wait'};
  if(d.action==='switch')return this.switch(owner);
  if(d.action==='repeat')return this.repeat(owner);
  if(d.action==='unclear')return this.controlLine(owner,'I missed that. Could you say it again?','clarify',null);
  if(d.action==='offer_switch'&&!this.narrowed){this.narrowed=true;return this.controlLine(owner,'Which part could you explain with one concrete example?','clarify',null);}
  if(d.line)return this.controlLine(owner,d.line,d.action,null);
  const latest=this.evidence(owner).find(e=>e.id===input.itemId);
  if(!latest)return this.fallback(owner,input.itemId,'no-safe-evidence');
  const previousPending=this.pendingOwnership??[];
  const changes=correctedClaims([...super.evidence(owner),...previousPending],latest);
  const correcting=changes.retracted.length>0||changes.ambiguous.length>0;
  if(/\b(?:previous version|no longer|different project|changed project)\b/i.test(latest.text))this.projectContextWithdrawn=true;
  for(const id of changes.retracted)this.retracted.add(id);
  for(const e of changes.context)this.contextOnly.set(e.id,e);
  for(const e of changes.withdrawn)this.withdrawn.set(e.id,e);
  if(previousPending.length&&!changes.ambiguous.length&&changes.retracted.length){for(const e of previousPending)if(!changes.retracted.includes(e.id)){this.disputed.delete(e.id);this.state.dispute(owner,e.id,{confirm:true});}this.pendingOwnership=[];}
  if(changes.ambiguous.length){this.pendingOwnership=super.evidence(owner).filter(e=>changes.ambiguous.includes(e.id));for(const id of changes.ambiguous){this.disputed.add(id);this.state.dispute(owner,id);}this.disputed.add(latest.id);this.state.dispute(owner,latest.id);return this.controlLine(owner,'Which part are you referring to?','clarify',null);}
  const revision=this.state.version,epoch=this.epoch,abort=new AbortController();
  const context=this.context(owner,latest,correcting);
  const request={id:input.itemId,abort};this.inflight=request;
  request.promise=this.decide(owner,{latest,context,revision,epoch,abort}).then(result=>({...result,acceptedInputId:latest.id})).finally(()=>{if(this.inflight===request)this.inflight=null;});
  return request.promise;
 }
 context(owner,latest,correcting){
  const evidence=[...this.contextOnly.values(),...this.evidence(owner)];const previous=evidence.filter(e=>e.id!==latest.id);const anchors=previous.filter(e=>tokens(e.text).some(w=>tokens(latest.text).includes(w))).slice(0,3);const recent=[...new Map([...previous.slice(0,1),...anchors,...previous.slice(-4)].map(e=>[e.id,e])).values()];
  const question=this.projectContextWithdrawn?'':this.questions.get(latest.parentQuestionId)?.line??'';
  const scopes=responsibilityClaims(this.evidence(owner));
  const testingOnly=/\b(?:only|just)\b.{0,25}\btest|test harness|another (?:team|engineer).*implement/i.test(latest.text)&&!/\bI (?:did |also )?(?:own|implemented|built|designed) (?!the test|a test)/i.test(latest.text);
  return {role:this.session.role,level:this.level,remainingSeconds:this.state.remaining(),question,latest:{id:latest.id,text:latest.text},evidence:[...recent,latest].map(e=>({id:e.id,text:e.text})),
   // Only the independently confirmed, revision-bound follow-up permission
   // allows selected excerpts. Any later correction withdraws document hints.
   authorisedProjectFacts:this.session.preparedProject?.followupConsent&&!this.projectContextWithdrawn?[{sourceId:this.session.preparedProject.sourceId,text:this.session.preparedProject.description.split(/(?<=[.!?])\s+|\n/).filter(line=>!this.withdrawn.size||!responsibilityClaims([{id:'hint',text:line}]).some(c=>c.kind==='implementation'&&[...this.withdrawn.values()].some(w=>tokens(w.text).some(t=>c.words.includes(t))))).join(' '),kind:'topic-hint-not-ownership'}]:[],jdPreference:this.session.preparedProject?.followupConsent&&!this.projectContextWithdrawn?this.session.preparedProject.jobRequirement??null:null,correction:correcting,testingOnly,scopes,
   retracted:[...this.withdrawn.values()],
   tasks:this.projectContextWithdrawn?[]:this.taskLog.slice(-20),excluded:this.projectContextWithdrawn?[]:[...this.excludedThreads],permittedMoves:['clarify','probe','close'],
   thread:{candidateWork:recent.filter(e=>/\bI\b/i.test(e.text)).map(e=>e.id),teamWork:recent.filter(e=>/\bwe|team\b/i.test(e.text)).map(e=>e.id),uncertainty:'Unmentioned facts remain unknown; hypothetical interviewer conditions are not candidate work.'}};
 }
 async decide(owner,{latest,context,revision,epoch,abort}){
  const start=this.now();let timer,reason='provider-failure';
  const cancelled=()=>this.finished||epoch!==this.epoch||revision!==this.state.version||abort.signal.aborted||this.state.remaining()<15;
  try{
   const wait=Math.min(this.timeoutMs,Math.max(0,(this.state.remaining()-15)*1000));
   this.calls++;
   const proposal=await Promise.race([this.provider({apiKey:this.apiKey,model:this.model,input:context,signal:abort.signal}),new Promise((_,reject)=>{timer=setTimeout(()=>{reason='timeout';abort.abort('timeout');reject(new Error('timeout'));},wait);}),new Promise((_,reject)=>abort.signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true}))]);
   if(cancelled())return {...this.snapshot(),approval:null,action:'ignore'};
   const validation=validateAdaptive(proposal,{...context,tasks:this.taskLog,excluded:this.excludedThreads});
   if(!validation.ok){reason='rejected:'+validation.reason;throw new Error(reason);}
   if(proposal.move==='close'){if(this.taskLog.length<3)throw new Error('premature-close');return this.end(owner);}
   const point=validation.demand;const related=this.taskLog.filter(t=>t.demand===point&&tokens(t.line).filter(w=>tokens(proposal.question).includes(w)).length>=4);const n=related.length;
   if(n>=2){this.state.offerSwitch(owner);return this.controlLine(owner,'Would you like to try a different topic?','offer_switch',null);}
   // Supersession is permitted only after a real explicit correction; it cannot
   // replace arbitrary state or manufacture an assessment.
   for(const id of proposal.supersedes)this.retracted.add(id);
   const task={key:`adaptive:${latest.id}`,role:this.session.role,topic:this.topic,decision:proposal.subject,constraint:proposal.constraint||'clarification',target:proposal.target,line:proposal.question.trim()};
   const result=this.choose(owner,task,proposal.move,latest.id);
   if(result.approval){this.pointCounts.set(point,n+1);this.taskLog.push({line:task.line,demand:point,subject:proposal.subject,constraint:proposal.constraint,sourceIds:proposal.sourceIds});this.trace.push({inputId:latest.id,outcome:'generated',elapsedMs:this.now()-start});}
   return result;
  }catch{
   if(epoch!==this.epoch||revision!==this.state.version||this.finished||(abort.signal.aborted&&abort.signal.reason!=='timeout'))return {...this.snapshot(),approval:null,action:'ignore'};
   if(this.state.remaining()<15)return this.end(owner);
   this.trace.push({inputId:latest.id,outcome:'fallback',reason,elapsedMs:this.now()-start});return this.fallback(owner,latest.id,reason);
  }finally{clearTimeout(timer);}
 }
 fallback(owner,inputId,reason){
  const text=this.evidence(owner).find(e=>e.id===inputId)?.text??'';
  const checked=/\b(?:i|we)\b[^.!?]*\b(?:tested|replayed|verified|reproduced|checked|measured|ran)\b/i.test(text);
  const result=/\b(?:returned|showed|observed|result was|found|reduced|increased|failed|passed)\b/i.test(text);
  const decision=/\b(?:i|we)\b[^.!?]*\b(?:moved|chose|implemented|built|used|changed|added|designed|ignored)\b/i.test(text);
  const lines=checked&&!result?[['check','What result did you see when you ran that check?'],['gap','Which behavior was still untested?']]:result?[['gap','Which behavior was still untested?'],['meaning','What does that mean in the part you worked on?']]:decision?[['choice','What made that approach a good fit for your part of the project?'],['cost','What was the main cost of that choice?']]:[['ownership','Which part did you personally work on?'],['meaning','What does that mean in the part you worked on?']];
  const entry=lines.find(([key])=>!this.fallbacks.has(key));
  if(!entry){this.state.offerSwitch(owner);return this.controlLine(owner,'Would you like to try a different topic?','offer_switch',null);}
  this.fallbacks.add(entry[0]);return {...this.controlLine(owner,entry[1],'clarify',inputId),fallback:true};
 }
}
