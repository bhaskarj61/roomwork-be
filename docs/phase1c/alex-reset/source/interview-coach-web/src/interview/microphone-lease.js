// A grant arriving after navigation/cancellation is never attached or left live.
export class MicrophoneLease {
 constructor(){this.revision=0;this.stream=null;}
 cancel(){this.revision++;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;}
 async request(getUserMedia,constraints){this.cancel();const revision=this.revision;const stream=await getUserMedia(constraints);if(revision!==this.revision){stream.getTracks().forEach(t=>t.stop());return null;}this.stream=stream;return stream;}
}
