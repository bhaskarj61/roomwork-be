export const VOICE_UNAVAILABLE='Voice preview unavailable. Read Alex’s question below.';
export const ALEX_PREVIEW="Let’s start with your project. What part did you work on?";
export function localEnglishVoice(voices=[]) {
 const rank=v=>/^en-IN$/i.test(v.lang)?0:/^en-GB$/i.test(v.lang)?1:/^en-US$/i.test(v.lang)?2:3;
 return voices.filter(v=>v.localService===true&&/^en(?:-|$)/i.test(v.lang)).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'en')||a.voiceURI.localeCompare(b.voiceURI,'en'))[0]??null;
}
export class LocalScreenVoice {
 constructor({synthesis=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,onState=()=>{}}={}){Object.assign(this,{synthesis,Utterance,onState});this.epoch=0;this.onVoicesChanged=()=>{this.localVoice=localEnglishVoice(this.synthesis?.getVoices());};this.synthesis?.addEventListener?.('voiceschanged',this.onVoicesChanged);this.onVoicesChanged();}
 dispose(){this.stop('dispose');this.synthesis?.removeEventListener?.('voiceschanged',this.onVoicesChanged);}
 available(){return Boolean(this.Utterance&&localEnglishVoice(this.synthesis?.getVoices()));}
 stop(reason='stop'){const active=this.active;this.active=null;this.epoch++;this.synthesis?.cancel();active?.finish('interrupted',reason);}
 speak(approval,callbacks){
  this.stop('replacement');const epoch=this.epoch;const voice=localEnglishVoice(this.synthesis?.getVoices());
  if(!voice||!this.Utterance){this.onState(VOICE_UNAVAILABLE);callbacks?.onError?.('unavailable');return false;}
  const line=new this.Utterance(approval.text);line.voice=voice;line.lang=voice.lang;line.rate=1;line.pitch=1;let terminal=false;
  const finish=(outcome,reason)=>{if(terminal)return;terminal=true;if(this.active?.line===line)this.active=null;if(outcome==='ended'){this.onState('Listening');callbacks?.onEnd?.();}else if(outcome==='interrupted')callbacks?.onInterrupted?.(reason);else{this.onState(VOICE_UNAVAILABLE);callbacks?.onError?.(reason);}};
  this.active={line,finish};line.onstart=()=>{if(epoch===this.epoch&&!terminal){this.onState('Alex is speaking');callbacks?.onStart?.();}};
  line.onend=()=>{if(epoch===this.epoch)finish('ended');};line.onerror=e=>{if(epoch===this.epoch)finish('errored',e?.error??'speech-error');};
  try{this.synthesis.speak(line);return true;}catch{finish('errored','speech-error');return false;}
 }
}
