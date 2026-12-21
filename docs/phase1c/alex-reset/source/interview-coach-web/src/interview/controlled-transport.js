import {playbackEcho} from './audio-origin.js';
import {LocalScreenVoice,VOICE_UNAVAILABLE} from './local-screen-voice.js';
const invalid=()=>new Error('The controlled voice connection could not be verified.');
export function verifiedTextSession(session){return session?.output_modalities?.length===1&&session.output_modalities[0]==='text'&&session.audio?.input?.turn_detection?.create_response===false;}
export class ControlledTransport {
 constructor({api,session,stream,owner,onUpdate,onFinish,voice,peerFactory=()=>new RTCPeerConnection()}) {
  Object.assign(this,{api,session,stream,owner,onUpdate,onFinish,peerFactory});this.voice=voice??new LocalScreenVoice({onState:status=>{if(!this.adaptive)this.update({status});}});this.epoch=0;this.deliveryEpoch=0;this.contextBlocked=false;this.turns=[];this.pending=false;this.inputParents=new Map();this.seen=new Set();this.heard=false;this.closed=false;this.userMuted=false;this.audioWindows=new Map();this.playbackWindows=[];this.audioItems=new Map();this.rejectedItems=new Set();this.diagnostics=[];this.origin=performance.now();this.finalTimers=new Map();this.captureTimeoutMs=5000;this.idleTimeoutMs=30000;
 }
 update(patch){this.onUpdate?.(patch);}
 async post(body){return this.api(`/sessions/${this.session.id}/screen`,body);}
 async connect(resuming=false){
  this.clearCaptureTimers();this.stopPlayback('connect');this.listeningWindow=null;this.inputUncertain=null;this.deliveryEpoch++;if(this.contextBlocked)await this.withdrawContext();this.verified=false;this.pending=false;this.ticket=null;this.epoch++;const epoch=this.epoch;this.update({status:resuming?'Reconnecting…':'Connecting…'});
  const credential=await this.api(`/sessions/${this.session.id}/realtime-token`,{});if(!credential.phase1A)throw invalid();this.adaptive=credential.phase1C===true;this.verified=false;this.syncMic();
  this.peer?.close();this.peer=this.peerFactory();
  // Never bind an incoming assistant media track to any audio sink.
  this.peer.ontrack=event=>event.track.stop();
  this.audioClockStart=performance.now();this.stream.getTracks().forEach(t=>this.peer.addTrack(t,this.stream));
  this.channel=this.peer.createDataChannel('roomwork-controlled');
  this.channel.onmessage=event=>{if(epoch!==this.epoch||this.closed)return;try{const message=JSON.parse(event.data);
   // Candidate speech cancels a pending proposal promptly, never an active playback.
   if(this.adaptive&&message.type==='input_audio_buffer.speech_started'){
    this.handle(message,resuming).catch(()=>this.update({recoverable:true}));return;
   }
   this.events=(this.events??Promise.resolve()).then(()=>epoch===this.epoch&&!this.closed?this.handle(message,resuming):undefined).catch(()=>this.update({status:'Reconnecting…',recoverable:true}));
  }catch{}};
  this.peer.onconnectionstatechange=()=>{if(['failed','disconnected'].includes(this.peer.connectionState)){this.verified=false;this.clearCaptureTimers();this.stopPlayback('disconnect');this.epoch++;this.pending=false;this.syncMic();this.post({operation:'interrupt'}).catch(()=>{});this.update({status:'Reconnecting…',recoverable:true});}};
  const offer=await this.peer.createOffer();await this.peer.setLocalDescription(offer);
  const response=await fetch('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:`Bearer ${credential.value}`,'Content-Type':'application/sdp'},body:offer.sdp});
  if(!response.ok)throw invalid();await this.peer.setRemoteDescription({type:'answer',sdp:await response.text()});
 }
 async accept(result){
  if(this.closed||this.contextBlocked)return;
  const deliveryEpoch=this.deliveryEpoch;
  this.update({remainingSeconds:result.remainingSeconds,...(typeof result.contextSharing==='boolean'?{contextSharing:result.contextSharing}:{})});
  if(!result.approval&&this.approval&&Number.isInteger(result.revision)){this.approval.revision=result.revision;if(this.listeningWindow?.parent.questionId===this.approval.questionId)this.listeningWindow.parent.revision=result.revision;}
  if(result.action==='end'){this.voice.stop();this.update({endRequested:true});return;}
  if(result.complete||result.action==='close'){await this.finish();return;}
  if(result.action==='capture-recovery'){this.update({status:'We couldn’t capture a complete answer. Please check your microphone and try again.'});return;}
  if(result.action==='wait'){this.syncMic();this.update({status:this.userMuted?'Muted':'Listening'});return;}
  if(result.action==='proposal'){
   if(this.adaptive)return; // Server owns all Phase 1C text decisions.
   if(this.pending)return;this.pending=true;this.ticket=result.ticket;
   this.channel.send(JSON.stringify({type:'response.create',response:{conversation:'none',input:[],output_modalities:['text'],metadata:{ticket:result.ticket},max_output_tokens:350,instructions:`Select one question from these server reviewed options: ${JSON.stringify(result.options)}. Return JSON only with key and text, copying the selected option exactly. Do not add text.`}}));return;
  }
  const a=result.approval;if(!a)return;
  const epoch=this.epoch;const claimed=await this.post({operation:'claim',deliveryId:a.deliveryId,revision:a.revision});
  const valid=()=>!this.closed&&!this.contextBlocked&&epoch===this.epoch&&deliveryEpoch===this.deliveryEpoch;
  if(!valid()||!claimed.approved||claimed.revision!==a.revision)return;
  if(this.seen.has(a.deliveryId))return;this.seen.add(a.deliveryId);
  if(!valid())return;this.approval=a;this.turns=this.turns.filter(t=>t.id!==a.questionId);this.turns.push({id:a.questionId,speaker:'Alex',text:a.text});
  this.update({question:a.text,questionId:a.questionId,turns:[...this.turns],pending:false,...(!this.adaptive?{status:'Listening'}:{})});
  // delivered acknowledges the approved caption. It is not a speech-completion receipt.
  if(!valid())return;await this.post({operation:'delivered',questionId:a.questionId,revision:a.revision});
  if(!valid())return;if(this.adaptive)this.play(a);else this.voice.speak(a);
 }
 async handle(event,resuming=false){
  if(this.closed)return;
  if(event.type==='session.created'||event.type==='session.updated'){
   if(!verifiedTextSession(event.session)){this.stop();this.update({status:VOICE_UNAVAILABLE,error:'The text-only session configuration was not confirmed.'});return;}
   if(this.verified)return;this.verified=true;if(!this.adaptive)this.syncMic();
   if(resuming){const state=await this.api(`/sessions/${this.session.id}/state`);this.syncMic();this.update({remainingSeconds:state.remainingSeconds,status:this.adaptive?'Audio stopped. You can replay the question or answer in text.':'Listening'});return;}
   await this.accept(await this.post({operation:'open'}));return;
  }
  if(!this.verified)return;
  // Draft deltas and direct audio never enter the display, transcript or speaker.
  if(event.type==='response.done'){
   if(!this.pending||event.response?.metadata?.ticket!==this.ticket)return;
   this.pending=false;let proposal={};try{proposal=JSON.parse(event.response.output.flatMap(i=>i.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join(''));}catch{}
   await this.accept(await this.post({operation:'proposal',ticket:this.ticket,key:proposal.key,text:proposal.text}));return;
  }
  if(this.adaptive&&['input_audio_buffer.speech_started','input_audio_buffer.speech_stopped','conversation.item.input_audio_transcription.completed'].includes(event.type)){await this.audioEvent(event);return;}
  if(event.type==='input_audio_buffer.speech_started'){
   if(event.item_id&&this.approval)this.inputParents.set(event.item_id,{...this.approval});
   this.pending=false;this.ticket=null;
   this.voice.stop();this.update({status:'Listening'});await this.post({operation:'input-start'});
   if(this.approval)await this.post({operation:'interrupt'}).then(s=>{if(this.approval){this.approval.revision=s.revision;const parent=this.inputParents.get(event.item_id);if(parent)parent.revision=s.revision;}});return;
  }
  if(event.type==='input_audio_buffer.speech_stopped'){await this.accept(await this.post({operation:'input-stop'}));return;}
  if(event.type==='conversation.item.input_audio_transcription.completed'){
   const text=event.transcript?.trim();if(!text||!event.item_id||!this.approval)return;
   const normalized=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
   if(normalized(this.approval.text)===normalized(text))return; // speaker echo, never candidate evidence
   await this.answer(text,event.item_id,this.inputParents.get(event.item_id));return;
  }
  if(this.adaptive&&event.type==='conversation.item.input_audio_transcription.failed'){this.captureFailed(event.item_id,'transcription-failed');return;}
  if(event.type==='error'){this.pending=false;this.verified=false;this.stopPlayback('provider-error');this.syncMic();this.update({error:'The voice connection had an issue. Reconnect or continue with text.',status:VOICE_UNAVAILABLE,recoverable:true});}
 }
 async answer(text,itemId=crypto.randomUUID(),parent=this.approval,provenance={source:'typed'}){
  if(this.closed||this.contextBlocked||!this.approval||!text.trim())return;this.stopPlayback('answer');
  const answerEpoch=this.answerEpoch=(this.answerEpoch??0)+1;this.update({status:'Thinking…'});
  const result=await this.post({operation:'turn',itemId,text,questionId:parent?.questionId,revision:parent?.revision,...(this.adaptive?{provenance}:{})});
  if(this.closed)return;
  if(result.acceptedInputId===itemId&&!this.turns.some(t=>t.id===itemId)){this.turns.push({id:itemId,speaker:'You',text});this.update({turns:[...this.turns]});}
  if(this.adaptive&&answerEpoch!==this.answerEpoch)return;
  if(!['ignore','reconcile'].includes(result.action)&&this.pending){this.channel?.send(JSON.stringify({type:'response.cancel'}));this.pending=false;this.ticket=null;}
  if(result.inputAccepted!==false&&!['ignore','reconcile','capture-recovery'].includes(result.action)&&!this.turns.some(t=>t.id===itemId))this.turns.push({id:itemId,speaker:'You',text});
  this.update({turns:[...this.turns]});await this.accept(result);
 }
 clearCaptureTimers(){for(const timer of this.finalTimers.values())clearTimeout(timer);this.finalTimers.clear();clearTimeout(this.idleTimer);}
 captureFailed(itemId,reason){clearTimeout(this.finalTimers.get(itemId));this.finalTimers.delete(itemId);if(this.closed||!this.verified)return;this.diagnostic('capture-recovery',{itemId,reason});this.update({captureRecovery:true,status:'We couldn’t capture a complete answer. Try again or type your answer.'});}
 armIdle(){clearTimeout(this.idleTimer);this.idleTimer=setTimeout(()=>{if(!this.closed&&this.verified&&!this.playback&&!this.userMuted&&!this.activeSpeech)this.update({idleMicCheck:true});},this.idleTimeoutMs);this.idleTimer.unref?.();}
 retryCapture(){for(const timer of this.finalTimers.values())clearTimeout(timer);this.finalTimers.clear();this.activeSpeech=false;this.inputUncertain=null;this.listeningWindow=this.approval?{id:crypto.randomUUID(),parent:{...this.approval},openedAt:performance.now()}:null;this.update({captureRecovery:false,idleMicCheck:false,uncertainAnswer:null,status:this.userMuted?'Muted':'Listening'});this.syncMic();this.armIdle();}
 diagnostic(event,extra={}){this.diagnostics.push({event,ms:Math.round(performance.now()-this.origin),sessionId:this.session.id,questionId:this.approval?.questionId,revision:this.approval?.revision,attemptId:this.playback?.id,micEnabled:this.stream.getAudioTracks?.().some(t=>t.enabled)??false,...extra});if(this.diagnostics.length>200)this.diagnostics.shift();}
 syncMic(){const enabled=Boolean(!this.closed&&this.verified&&!this.contextBlocked&&!this.userMuted&&!this.playback&&!this.inputUncertain);for(const t of this.stream.getAudioTracks?.()??this.stream.getTracks().filter(t=>t.kind==='audio'))t.enabled=enabled&&t.readyState!=='ended';this.update({muted:this.userMuted,inputEnabled:enabled});}
 setMuted(value){this.userMuted=Boolean(value);this.syncMic();this.update({muted:this.userMuted,status:this.userMuted?'Muted':this.playback?.started?'Alex is speaking':this.playback?'Preparing audio…':this.verified?'Listening':'Reconnecting…'});}
 stopPlayback(reason){if(!this.adaptive){this.voice.stop(reason);return;}const p=this.playback;if(p)this.terminalPlayback(p,'interrupted',reason);this.voice.stop(reason);this.diagnostic('stop',{caller:reason});}
 play(a){this.stopPlayback('replacement');const p={id:crypto.randomUUID(),approval:{...a},epoch:this.epoch,deliveryEpoch:this.deliveryEpoch,started:false,terminal:false,audioFrom:performance.now()-this.audioClockStart};this.playbackWindows.push(p);if(this.playbackWindows.length>100)this.playbackWindows.shift();this.playback=p;this.listeningWindow=null;this.syncMic();this.update({status:'Preparing audio…',speaking:false,answerNow:true});this.diagnostic('queued');
  this.playbackPost=this.post({operation:'playback',attemptId:p.id,questionId:a.questionId,revision:a.revision,outcome:'queued'}).catch(()=>{if(this.playback===p)this.terminalPlayback(p,'errored','playback-ack');});
  const current=()=>!p.terminal&&!this.closed&&this.playback===p&&p.epoch===this.epoch&&p.deliveryEpoch===this.deliveryEpoch;
  const callbacks={onStart:()=>{if(!current())return;p.started=true;this.diagnostic('started');this.playbackPost=this.playbackPost.then(()=>this.post({operation:'playback',attemptId:p.id,questionId:a.questionId,revision:a.revision,outcome:'started'})).catch(()=>this.terminalPlayback(p,'errored','playback-ack'));this.update({status:'Alex is speaking',speaking:true,answerNow:true});},onEnd:()=>{if(current())this.terminalPlayback(p,'ended','native-end');},onError:()=>{if(current())this.terminalPlayback(p,'errored','native-error');},onInterrupted:reason=>{if(current())this.terminalPlayback(p,'interrupted',reason);}};
  p.watchdog=setTimeout(()=>{if(current()){this.terminalPlayback(p,'timed-out','watchdog');this.voice.stop('watchdog');}},Math.min(45000,Math.max(10000,a.text.length*100)));p.watchdog.unref?.();
  const ok=this.voice.speak(a,callbacks);if(ok===false&&current())this.terminalPlayback(p,'errored','unavailable');
 }
 terminalPlayback(p,outcome,reason){if(p.terminal)return;p.terminal=true;p.audioTo=performance.now()-this.audioClockStart;clearTimeout(p.watchdog);this.diagnostic(outcome,{attemptId:p.id,reason});if(this.playback===p)this.playback=null;
  const active=!this.closed&&p.epoch===this.epoch&&p.deliveryEpoch===this.deliveryEpoch;
  this.playbackPost=(this.playbackPost??Promise.resolve()).then(()=>this.post({operation:'playback',attemptId:p.id,questionId:p.approval.questionId,revision:p.approval.revision,outcome})).catch(()=>{});
  if(!active)return;
  if(outcome==='ended'||reason==='answer-now')this.listeningWindow={id:crypto.randomUUID(),parent:{...this.approval},openedAt:performance.now()};
  this.syncMic();this.armIdle();this.update({speaking:false,answerNow:false,status:this.userMuted?'Muted':outcome==='ended'||reason==='answer-now'?'Listening':'Audio stopped. You can replay the question or answer in text.'});
 }
 async answerNow(){if(!this.adaptive||!this.playback||this.contextBlocked)return;const p=this.playback;this.stopPlayback('answer-now');this.interruptionPost=this.playbackPost.then(()=>this.post({operation:'interrupt'}));const state=await this.interruptionPost;if(this.closed||this.approval?.questionId!==p.approval.questionId)return;this.approval.revision=state.revision;if(this.listeningWindow)this.listeningWindow.parent={...this.approval};this.syncMic();}
 async audioEvent(event){const id=event.item_id;if(!id||this.rejectedItems.has(id))return;
  if(event.type==='input_audio_buffer.speech_started'){
   if(this.playback||this.closed||this.contextBlocked||this.userMuted||!this.listeningWindow||Number.isFinite(event.audio_start_ms)&&this.playbackWindows.some(p=>event.audio_start_ms>=p.audioFrom&&event.audio_start_ms<=(p.audioTo??Infinity))){this.rejectedItems.add(id);this.diagnostic('input-rejected',{itemId:id,reason:'gate-closed'});return;}
   if(this.audioItems.has(id))return;
   await this.interruptionPost;
   const window=this.listeningWindow;const record={windowId:window.id,parent:{...window.parent},started:true,epoch:this.epoch};this.audioItems.set(id,record);this.activeSpeech=true;clearTimeout(this.idleTimer);this.diagnostic('speech-start',{itemId:id});this.update({captureRecovery:false,idleMicCheck:false});
   this.answerEpoch=(this.answerEpoch??0)+1;this.pending=false;this.ticket=null;
   record.ready=(async()=>{await this.playbackPost;const state=await this.post({operation:'input-start',itemId:id,inputWindowId:window.id,questionId:record.parent.questionId,revision:record.parent.revision});if(state.inputAccepted===false){record.rejected=true;return;}if(state.revision!==undefined)record.parent.revision=state.revision;})();await record.ready;return;
  }
  const record=this.audioItems.get(id);
  if(event.type==='input_audio_buffer.speech_stopped'){if(record&&!record.rejected){this.activeSpeech=false;this.diagnostic('speech-stop',{itemId:id});const timer=setTimeout(()=>{if(!this.seen.has('input:'+id))this.captureFailed(id,'missing-final');},this.captureTimeoutMs);timer.unref?.();this.finalTimers.set(id,timer);await this.accept(await this.post({operation:'input-stop'}));}return;}
  const text=event.transcript?.trim();clearTimeout(this.finalTimers.get(id));this.finalTimers.delete(id);this.activeSpeech=false;this.diagnostic('final-transcript',{itemId:id,nonEmpty:Boolean(text)});if(!text){this.captureFailed(id,'empty-final');return;}if(this.seen.has('input:'+id))return;
  if(!record){if(playbackEcho(text,this.approval?.text))return;this.inputUncertain={id,text,parent:this.listeningWindow?.parent??(this.approval?{...this.approval}:null)};this.syncMic();this.update({uncertainAnswer:text,status:'Check what we heard',speaking:false});return;}
  await record.ready;if(record.rejected||record.epoch!==this.epoch||this.closed||this.contextBlocked)return;
  if(playbackEcho(text,record.parent.text)){this.rejectedItems.add(id);return;}
  if(record.parent.questionId!==this.approval?.questionId){this.rejectedItems.add(id);return;}
  this.seen.add('input:'+id);await this.answer(text,id,record.parent,{source:'audio',inputWindowId:record.windowId,confirmed:true});
 }
 async confirmUncertain(use){const u=this.inputUncertain;if(!u)return;this.inputUncertain=null;this.update({uncertainAnswer:null});this.syncMic();if(use&&u.parent&&u.parent.questionId===this.approval?.questionId)await this.answer(u.text,u.id,u.parent,{source:'confirmed-audio',confirmed:true});else this.update({status:this.userMuted?'Muted':'Listening'});}
 async withdrawContext(){
  this.deliveryEpoch++;this.answerEpoch=(this.answerEpoch??0)+1;this.contextBlocked=true;this.stopPlayback('withdraw-context');this.syncMic();this.update({contextWithdrawal:'pending',status:'Stopping project sharing…',pending:true,question:''});
  try{const result=await this.post({operation:'withdraw-context'});if(this.closed)return;if(result.contextSharing!==false)throw Error('Sharing not reconciled');this.contextBlocked=false;this.syncMic();this.update({contextWithdrawal:null,contextSharing:false,pending:false});await this.accept(result);}
  catch(error){if(!this.closed)this.update({contextWithdrawal:'failed',pending:true,recoverable:true,status:'Sharing confirmation failed. Retry before continuing.'});throw error;}
 }
 async repeat(){if(this.contextBlocked)return;this.stopPlayback('repeat');await this.accept(await this.post({operation:'repeat'}));}
 async skip(){this.stopPlayback('skip');await this.answer('Skip this topic.');}
 async interrupt(){this.stopPlayback('interrupt');const s=await this.post({operation:'interrupt'});if(this.approval)this.approval.revision=s.revision;}
 async finish(){if(this.closed)return;this.closed=true;this.clearCaptureTimers();this.deliveryEpoch++;this.stopPlayback('end');this.syncMic();this.channel?.close();this.peer?.close();this.stream.getTracks().forEach(t=>t.stop());await this.post({operation:'end'});this.onFinish?.();}
 stop(){this.closed=true;this.clearCaptureTimers();this.clearCaptureTimers();this.deliveryEpoch++;this.epoch++;this.stopPlayback('stop');this.syncMic();this.channel?.close();this.peer?.close();this.stream?.getTracks().forEach(t=>t.stop());this.voice.dispose?.();}
}
