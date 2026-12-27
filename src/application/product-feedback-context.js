/** Read-only context. Never calls a provider or changes an allowance. */
export function productFeedbackContext({sessions,ready,plans,payments,pool}){
 return {
  async interview(owner,id){
   const saved=await ready.savedReport(owner,id),session=sessions.get(id,owner);
   if(saved){const meta=saved.report?.interviewMetadata;return {role:saved.role,level:saved.level,interviewType:meta?.freeScreen===true?'free':meta?.freeScreen===false?'starter':'unknown'};}
   if(session&&(session.status==='completed'||session.reportMetadata)){return {role:session.role,level:session.level,interviewType:session.maxDurationSeconds===240?'free':session.maxDurationSeconds===900?'starter':'unknown'};}
   return null;
  },
  async purchase(user){
   const [allowance,capabilities]=await Promise.all([plans.state(user.id),payments.capabilities(user)]);
   let pending=null;
   if(capabilities.enabled&&pool){const table=capabilities.mode==='live'?'live_payment_purchases':'test_payment_purchases';const rows=await pool.query(`SELECT id FROM ${table} WHERE user_id=$1 AND staging_id=$2 AND COALESCE(data->>'status','') NOT IN ('granted','failed','refunded') ORDER BY created_at DESC LIMIT 1`,[user.id,payments.config.stagingId]);pending=rows.rows[0]?.id??null;}
   return {pendingPayment:pending,canBuy:capabilities.enabled===true&&capabilities.paused===false&&capabilities.offers?.some(o=>o.id==='starter')===true,canGiveReason:allowance.availableInterviews===0&&allowance.reservedInterviews===0&&!pending&&capabilities.enabled===true&&capabilities.paused===false&&capabilities.offers?.some(o=>o.id==='starter')===true};
  }
 };
}
