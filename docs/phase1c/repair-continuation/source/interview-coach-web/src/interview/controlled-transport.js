import {LocalScreenVoice,VOICE_UNAVAILABLE} from './local-screen-voice.js';
const invalid=()=>new Error('The controlled voice connection could not be verified.');
export function verifiedTextSession(session){return session?.output_modalities?.length===1&&session.output_modalities[0]==='text'&&session.audio?.input?.turn_detection?.create_response===false;}
export class ControlledTransport {
 constructor({api,session,stream,owner,onUpdate,onFinish,voice,peerFactory=()=>new RTCPeerConnection()}) {
  Object.assign(this,{api,session,stream,owner,onUpdate,onFinish,peerFactory});this.voice=voice??new LocalScreenVoice({onState:status=>this.update({status})});this.epoch=0;this.deliveryEpoch=0;this.contextBlocked=false;this.turns=[];this.pending=false;this.inputParents=new Map();this.seen=new Set();this.heard=false;this.closed=false;
 }
 update(patch){this.onUpdate?.(patch);}
 async post(body){return this.api(`/sessions/${this.session.id}/screen`,body);}
 async connect(resuming=false){
  this.voice.stop();this.deliveryEpoch++;if(this.contextBlocked)await this.withdrawContext();this.verified=false;this.pending=false;this.ticket=null;this.epoch++;const epoch=this.epoch;this.update({status:resuming?'Reconnecting…':'Connecting…'});
  const credential=await this.api(`/sessions/${this.session.id}/realtime-token`,{});if(!credential.phase1A)throw invalid();this.adaptive=credential.phase1C===true;
  this.peer?.close();this.peer=this.peerFactory();
  // Never bind an incoming assistant media track to any audio sink.
  this.peer.ontrack=event=>event.track.stop();
  this.stream.getTracks().forEach(t=>this.peer.addTrack(t,this.stream));
  this.channel=this.peer.createDataChannel('roomwork-controlled');
  this.channel.onmessage=event=>{if(epoch!==this.epoch||this.closed)return;try{const message=JSON.parse(event.data);if(message.type==='input_audio_buffer.speech_started'){this.voice.stop();if(this.adaptive){this.answerEpoch=(this.answerEpoch??0)+1;this.handle(message,resuming).catch(()=>this.update({recoverable:true}));return;}}this.events=(this.events??Promise.resolve()).then(()=>epoch===this.epoch&&!this.closed?this.handle(message,resuming):undefined).catch(()=>this.update({status:'Reconnecting…',recoverable:true}));}catch{}};
  this.peer.onconnectionstatechange=()=>{if(['failed','disconnected'].includes(this.peer.connectionState)){this.voice.stop();this.epoch++;this.pending=false;this.post({operation:'interrupt'}).catch(()=>{});this.update({status:'Reconnecting…',recoverable:true});}};
  const offer=await this.peer.createOffer();await this.peer.setLocalDescription(offer);
  const response=await fetch('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:`Bearer ${credential.value}`,'Content-Type':'application/sdp'},body:offer.sdp});
  if(!response.ok)throw invalid();await this.peer.setRemoteDescription({type:'answer',sdp:await response.text()});
 }
 async accept(result){
  if(this.closed||this.contextBlocked)return;
  const deliveryEpoch=this.deliveryEpoch;
  this.update({remainingSeconds:result.remainingSeconds,...(typeof result.contextSharing==='boolean'?{contextSharing:result.contextSharing}:{})});
  if(!result.approval&&this.approval&&Number.isInteger(result.revision))this.approval.revision=result.revision;
  if(result.action==='end'){this.voice.stop();this.update({endRequested:true});return;}
  if(result.complete||result.action==='close'){await this.finish();return;}
  if(result.action==='wait'){this.update({status:'Listening'});return;}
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
  this.update({question:a.text,questionId:a.questionId,turns:[...this.turns],pending:false,status:'Listening'});
  if(!valid())return;this.voice.speak(a);
  if(!valid())return;await this.post({operation:'delivered',questionId:a.questionId,revision:a.revision});
 }
 async handle(event,resuming=false){
  if(this.closed)return;
  if(event.type==='session.created'||event.type==='session.updated'){
   if(!verifiedTextSession(event.session)){this.stop();this.update({status:VOICE_UNAVAILABLE,error:'The text-only session configuration was not confirmed.'});return;}
   if(this.verified)return;this.verified=true;
   if(resuming){const state=await this.api(`/sessions/${this.session.id}/state`);this.update({remainingSeconds:state.remainingSeconds,status:'Listening'});return;}
   await this.accept(await this.post({operation:'open'}));return;
  }
  if(!this.verified)return;
  // Draft deltas and direct audio never enter the display, transcript or speaker.
  if(event.type==='response.done'){
   if(!this.pending||event.response?.metadata?.ticket!==this.ticket)return;
   this.pending=false;let proposal={};try{proposal=JSON.parse(event.response.output.flatMap(i=>i.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join(''));}catch{}
   await this.accept(await this.post({operation:'proposal',ticket:this.ticket,key:proposal.key,text:proposal.text}));return;
  }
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
  if(event.type==='error'){this.pending=false;this.voice.stop();this.update({error:'The voice connection had an issue. Reconnect or continue with text.',status:VOICE_UNAVAILABLE,recoverable:true});}
 }
 async answer(text,itemId=crypto.randomUUID(),parent=this.approval){
  if(this.closed||this.contextBlocked||!this.approval||!text.trim())return;this.voice.stop();
  if(this.adaptive&&!this.turns.some(t=>t.id===itemId)){this.turns.push({id:itemId,speaker:'You',text});this.update({turns:[...this.turns]});}
  const answerEpoch=this.answerEpoch=(this.answerEpoch??0)+1;this.update({status:'Thinking…'});
  const result=await this.post({operation:'turn',itemId,text,questionId:parent?.questionId,revision:parent?.revision});
  if(this.closed||this.adaptive&&answerEpoch!==this.answerEpoch)return;
  if(!['ignore','reconcile'].includes(result.action)&&this.pending){this.channel?.send(JSON.stringify({type:'response.cancel'}));this.pending=false;this.ticket=null;}
  if(!['ignore','reconcile'].includes(result.action)&&!this.turns.some(t=>t.id===itemId))this.turns.push({id:itemId,speaker:'You',text});
  this.update({turns:[...this.turns]});await this.accept(result);
 }
 async withdrawContext(){
  this.deliveryEpoch++;this.answerEpoch=(this.answerEpoch??0)+1;this.contextBlocked=true;this.voice.stop();this.update({contextWithdrawal:'pending',status:'Stopping project sharing…',pending:true,question:''});
  try{const result=await this.post({operation:'withdraw-context'});if(this.closed)return;if(result.contextSharing!==false)throw Error('Sharing not reconciled');this.contextBlocked=false;this.update({contextWithdrawal:null,contextSharing:false,pending:false});await this.accept(result);}
  catch(error){if(!this.closed)this.update({contextWithdrawal:'failed',pending:true,recoverable:true,status:'Sharing confirmation failed. Retry before continuing.'});throw error;}
 }
 async repeat(){if(this.contextBlocked)return;this.voice.stop();await this.accept(await this.post({operation:'repeat'}));}
 async skip(){this.voice.stop();await this.answer('Skip this topic.');}
 async interrupt(){this.voice.stop();const s=await this.post({operation:'interrupt'});if(this.approval)this.approval.revision=s.revision;}
 async finish(){if(this.closed)return;this.closed=true;this.deliveryEpoch++;this.voice.stop();this.channel?.close();this.peer?.close();this.stream.getTracks().forEach(t=>t.stop());await this.post({operation:'end'});this.onFinish?.();}
 stop(){this.closed=true;this.deliveryEpoch++;this.epoch++;this.voice.stop();this.channel?.close();this.peer?.close();this.stream?.getTracks().forEach(t=>t.stop());this.voice.dispose?.();}
}
