async function switchOwner(other){if(window.roomworkOffline)return window.roomworkOffline.switchOwner(other);await fetch('/test/owner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({other})});window.dispatchEvent(new CustomEvent('roomwork:owner-change',{detail:other?'phase1b-other-synthetic':'phase1a-synthetic'}));}
// TEST ONLY: fake media, sign-in via disposable API, no external requests.
window.__offlineBoundary={local:[],simulated:[],blocked:[]};
const localFetch=window.fetch.bind(window);window.fetch=(url,options)=>{
 const target=new URL(String(url),location.href);
 if(target.origin===location.origin){window.__offlineBoundary.local.push(target.pathname);if(target.pathname==='/api/audio/voice-sample')return Promise.resolve(new Response(new Uint8Array(44),{headers:{'Content-Type':'audio/wav'}}));return localFetch(url,options);}
 if(target.hostname==='api.openai.com'){window.__offlineBoundary.simulated.push(target.href);return Promise.resolve(new Response('synthetic-sdp'));}
 window.__offlineBoundary.blocked.push(target.href);throw Error('External network blocked by isolated review fixture');
};
window.__fixtureTrace=[];
const trace=(event,detail={})=>window.__fixtureTrace.push({event,...detail});
const track={kind:'audio',enabled:true,stop(){trace('track.stop');}};
const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};
navigator.mediaDevices.getUserMedia=async()=>{trace('getUserMedia');if(window.__fixtureMicDenied)throw new DOMException('Synthetic microphone refusal','NotAllowedError');return stream;};
const nativeMediaPlay=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){trace('media.play',{id:this.id});if(window.__fixturePlaybackBlocked)return Promise.reject(new DOMException('Synthetic playback blocked','NotAllowedError'));this.onplaying?.();return Promise.resolve();};
HTMLMediaElement.prototype.pause=function(){trace('media.pause',{id:this.id});};
window.Audio=class{play(){setTimeout(()=>this.onended?.(),20);return Promise.resolve();}pause(){}};
window.RTCPeerConnection=class{
 constructor(){this.connectionState='connected';trace('peer.create');}
 addTrack(){trace('peer.addTrack');}
 createDataChannel(){this.channel={readyState:'open',close(){trace('channel.close');},send:s=>{const e=JSON.parse(s);window.__sent??=[];window.__sent.push(e);trace('send',e);if(e.type==='response.create'){const id='fake-'+window.__sent.length;setTimeout(()=>{this.emit({type:'response.created',response:{id}});this.emit({type:'output_audio_buffer.started',response_id:id});if(!window.__fixtureHoldSpeech)this.finishSpeech(id);},20);}}};window.__fixturePeer=this;return this.channel;}
 finishSpeech(id='fake-current'){this.emit({type:'response.output_audio_transcript.done',transcript:window.__fixtureQuestion||'Which part of this project did you personally work on?'});this.emit({type:'response.done',response:{id,status:'completed'}});this.emit({type:'output_audio_buffer.stopped',response_id:id});}
 emit(e){trace('receive',e);this.channel.onmessage?.({data:JSON.stringify(e)});}
 async createOffer(){return {sdp:'synthetic'};}
 async setLocalDescription(){}
 async setRemoteDescription(){trace('peer.remote');this.ontrack?.({streams:[new MediaStream()],track:{kind:'audio'}});}
 close(){trace('peer.close');this.connectionState='closed';}
};
document.addEventListener('DOMContentLoaded',()=>{const aside=document.createElement('aside');aside.setAttribute('aria-label','Offline test controls');aside.style='position:fixed;bottom:0;right:0;z-index:999;background:#fff;padding:8px;border:1px solid #142D35;font:12px system-ui';aside.innerHTML='<button id="fixture-answer">Send scripted test answer</button>';aside.querySelector('button').onclick=()=>window.__fixturePeer?.emit({type:'conversation.item.input_audio_transcription.completed',item_id:crypto.randomUUID(),transcript:'I built the submission flow and tested its successful response.'});document.body.append(aside);});

const pendingPdfs=[];window.__completeOfflinePdf=()=>pendingPdfs.shift()?.();
window.__offlinePdf={GlobalWorkerOptions:{},getDocument(){return {promise:new Promise(resolve=>pendingPdfs.push(()=>resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:'A private synthetic project. '.repeat(8)}]})})}))),destroy:async()=>{}};}};
document.addEventListener('DOMContentLoaded',()=>{const controls=document.querySelector('[aria-label="Offline test controls"]');
 for(const [label,action] of [
 ['Start delayed PDF',()=>window.roomworkOffline.readResume({name:'A-private.pdf',type:'application/pdf',size:200,arrayBuffer:async()=>new ArrayBuffer(2)})],
 ['Complete PDF',()=>window.__completeOfflinePdf?.()],
 ['Switch to B',()=>switchOwner(true)],['Switch to A',()=>switchOwner(false)],
 ['Show isolation snapshot',()=>{let out=document.getElementById('offline-snapshot');if(!out){out=document.createElement('pre');out.id='offline-snapshot';controls.append(out);}out.textContent=JSON.stringify({...window.roomworkOffline.snapshot(),storage:sessionStorage.getItem('roomwork:setup:v1'),boundary:window.__offlineBoundary});}],
 ['Hide test controls',()=>{controls.hidden=true;controls.style.display='none';}]
 ]){const b=document.createElement('button');b.textContent=label;b.onclick=action;controls.append(b);}
});

document.addEventListener('DOMContentLoaded',()=>{const controls=document.querySelector('[aria-label="Offline test controls"]');
 const add=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;controls.append(b);};
 const show=()=>{let out=document.getElementById('offline-trace');if(!out){out=document.createElement('pre');out.id='offline-trace';out.style='max-height:240px;max-width:700px;overflow:auto';controls.append(out);}out.textContent=JSON.stringify({trace:window.__fixtureTrace,sent:window.__sent,trackEnabled:track.enabled,audioCount:document.querySelectorAll('#remote-audio').length,boundary:window.__offlineBoundary});};
 add('Show voice trace',show);
 add('Hold synthetic speech',()=>{window.__fixtureHoldSpeech=true;});
 add('Finish synthetic speech',()=>window.__fixturePeer?.finishSpeech());
 add('First two spoken words',()=>window.__fixturePeer?.emit({type:'response.output_audio_transcript.delta',delta:'Hi there'}));
 add('Simulate candidate speaking',()=>window.__fixturePeer?.emit({type:'input_audio_buffer.speech_started'}));
 add('Simulate candidate stopped',()=>window.__fixturePeer?.emit({type:'input_audio_buffer.speech_stopped'}));
 add('Simulate connection dropped',()=>{const peer=window.__fixturePeer;if(peer){peer.connectionState='failed';peer.onconnectionstatechange?.();}});
 add('Refuse synthetic microphone',()=>{window.__fixtureMicDenied=true;});
 add('Allow synthetic microphone',()=>{window.__fixtureMicDenied=false;});
 add('Block synthetic playback',()=>{window.__fixturePlaybackBlocked=true;});
 add('Allow synthetic playback',()=>{window.__fixturePlaybackBlocked=false;});
 add('Use long synthetic question',()=>{window.__fixtureQuestion='How would you explain the trade-off between a simpler implementation and a resilient design when two users submit the same order? '+('longunbrokentoken'.repeat(22));});
 add('Reset synthetic trace',()=>{window.__fixtureTrace=[];window.__sent=[];});
 controls.style.maxWidth='500px';controls.style.maxHeight='110px';controls.style.top='0';controls.style.bottom='auto';controls.style.overflow='auto';
 document.addEventListener('keydown',e=>{if(!e.altKey||!e.shiftKey)return;const key=e.code;const actions={Digit1:'First two spoken words',Digit2:'Finish synthetic speech',Digit3:'Show voice trace',Digit4:'Simulate candidate speaking',Digit5:'Simulate candidate stopped',Digit6:'Send scripted test answer',Digit7:'Simulate connection dropped'};if(key==='KeyT'){controls.hidden=!controls.hidden;controls.style.display=controls.hidden?'none':'block';e.preventDefault();}else if(actions[key]){[...controls.querySelectorAll('button')].find(b=>b.textContent===actions[key])?.click();e.preventDefault();}});
});
