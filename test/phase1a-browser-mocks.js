// Browser-test-only synthetic media. Never imported in the real app.

window.__speech=[];window.__nativeVoiceCount=window.speechSynthesis?.getVoices().filter(v=>v.localService&&/^en/i.test(v.lang)).length;
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{localService:true,lang:'en-IN',name:'Synthetic local test sink',voiceURI:'test-local'}],cancel(){},speak(u){window.__speech.push(u.text);u.onstart?.();setTimeout(()=>u.onend?.(),15);},addEventListener(){},removeEventListener(){}}});
window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
navigator.mediaDevices.getUserMedia=async()=>{const c=new AudioContext();return c.createMediaStreamDestination().stream;};
const oldFetch=window.fetch.bind(window);window.fetch=(url,opts)=>String(url).includes('api.openai.com')?Promise.resolve(new Response('synthetic sdp')):oldFetch(url,opts);
window.RTCPeerConnection=class {constructor(){this.connectionState='connected';}addTrack(){}createDataChannel(){this.channel={readyState:'open',close(){},send:s=>{const e=JSON.parse(s);window.__sent??=[];window.__sent.push(e);}};return this.channel;}async createOffer(){return {type:'offer',sdp:'synthetic'};}async setLocalDescription(){}async setRemoteDescription(){setTimeout(()=>this.channel.onmessage?.({data:JSON.stringify({type:'session.created',session:{output_modalities:['text'],audio:{input:{turn_detection:{create_response:false}}}}})}),30);}close(){}}
