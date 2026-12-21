// Bind asynchronous feedback and dispute results to one active owner/session.
export class AsyncRunScope {
 constructor(){this.revision=0;this.key=null;}
 begin(owner,session){this.revision++;this.key=JSON.stringify([owner,session]);}
 clear(){this.revision++;this.key=null;}
 capture(){return {revision:this.revision,key:this.key};}
 current(ticket){return this.key!==null&&ticket.key===this.key&&ticket.revision===this.revision;}
}
