/** Existing preflight boundaries only; never attached to speech or turn events. */
export async function installPaidSavingGuard(app,{plans,sessions,prefix='/v1'}){
 app.addHook('preHandler',async(req,reply)=>{
  if(!req.user||req.method!=='POST')return;
  const path=req.url.split('?')[0];
  if(path===prefix+'/sessions'){
   const state=await plans.state(req.user.id);
   if(state.planId==='prep_pack'&&state.availableInterviews>0&&req.body?.saveProgress!==true)return reply.code(409).send({code:'PAID_SAVE_CONSENT_REQUIRED',error:'Paid interviews include saved feedback and up to two selected answer excerpts. Select saving before starting. No credit has been reserved.'});
  }else if(path.startsWith(prefix+'/sessions/')&&path.endsWith('/realtime-token')){
   const id=decodeURIComponent(path.split('/').at(-2)),session=sessions.get(id,req.user.id);
   const reservations=await plans.repository.savedReservations(req.user.id,id);
   if(reservations.some(r=>r.planId==='prep_pack'||r.source==='prep_pack')&&session?.saveProgress!==true)return reply.code(409).send({code:'PAID_SAVE_CONSENT_REQUIRED',error:'Saving consent is required for this paid interview.'});
  }
 });
}
