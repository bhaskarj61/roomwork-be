const ms=v=>v?new Date(v).getTime():NaN;
const size=a=>new Set(a).size;
const median=a=>{if(!a.length)return null;const s=a.sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
export function reliabilitySummary(d,r,now=Date.now()){
 const from=ms(r.from),to=ms(r.to),inside=t=>ms(t)>=from&&ms(t)<to,internal=new Set(d.internal||[]),eligible=id=>r.internal||!internal.has(id);
 const events=(d.reliability||[]).filter(e=>eligible(e.owner_id)),admissions=d.admissions.filter(a=>eligible(a.owner_id)&&inside(a.created_at));
 const bySession=new Map();for(const e of events){if(!e.session_id)continue;let rows=bySession.get(e.session_id);if(!rows){rows=new Map();bySession.set(e.session_id,rows);}if(!rows.has(e.kind)||ms(e.occurred_at)<ms(rows.get(e.kind)))rows.set(e.kind,e.occurred_at);}
 const reservations=new Map(d.reservations.filter(a=>eligible(a.user_id)).map(a=>[a.session_id,a]));
 const calls=new Map(d.calls.filter(a=>eligible(a.owner_id)).map(a=>[a.session_id,a]));
 const result={attempts:admissions.length,providerAllocations:0,successfulConnections:0,withSpeech:0,completed:0,earlyExits:0,neutral:0,technicalFailures:0,unknownOutcomes:0,open:0,reconnectSessions:0,reconnected:0,reportRequested:0,reportGenerated:0,reportDisplayed:0,insufficientEvidence:0,neutralIntentional:0,neutralTechnical:0,neutralUnknown:0};
 const durations=[],audio=[];let monitored=0;
 for(const a of admissions){const ev=bySession.get(a.session_id)||new Map(),res=reservations.get(a.session_id),call=calls.get(a.session_id);const has=k=>ev.has(k);if(call)result.providerAllocations++;if(ev.size)monitored++;
  if(has('realtime_connected'))result.successfulConnections++;if(has('candidate_speech'))result.withSpeech++;
  const done=res?.status==='consumed'&&(res.report_state==='completed'||['committed','published'].includes(res.recovery_state));
  if(done)result.completed++;
  if(has('user_ended')&&(!has('timed_out')))result.earlyExits++;
  const technical=res?.report_state==='failed'||has('connection_failed');
  if(technical)result.technicalFailures++;
  if(res?.report_state==='neutral'){result.neutral++;result.insufficientEvidence++;if(has('user_ended'))result.neutralIntentional++;else if(technical)result.neutralTechnical++;else {result.neutralUnknown++;result.unknownOutcomes++;}}
  const terminal=done||['neutral','failed'].includes(res?.report_state);
  if(!terminal){if(a.closed_at||ms(a.setup_expires_at)<=now&&!call||call&&now-ms(call.started_at)>20*60000)result.unknownOutcomes++;else result.open++;}
  if(has('reconnect_attempted')){result.reconnectSessions++;if(has('reconnect_succeeded'))result.reconnected++;}
  if(has('report_requested'))result.reportRequested++;if(has('report_generated'))result.reportGenerated++;if(has('report_displayed'))result.reportDisplayed++;
  // Only observed connection -> explicit terminal milestones provide an interview duration.
  const start=ms(ev.get('realtime_connected')),ends=['user_ended','timed_out','report_requested'].map(k=>ms(ev.get(k))).filter(t=>t>=start);if(Number.isFinite(start)&&ends.length)durations.push((Math.min(...ends)-start)/1000);
  const first=ms(ev.get('first_audio_playing'));if(Number.isFinite(start)&&first>=start)audio.push((first-start)/1000);
 }
 const observed=Boolean(d.reliabilityStartedAt)&&ms(d.reliabilityStartedAt)<to;
 if(!observed){for(const k of ['successfulConnections','withSpeech','earlyExits','reconnectSessions','reconnected','reportRequested','reportGenerated','reportDisplayed'])result[k]=null;}
 return {...result,observedSessions:monitored,coverage:observed?'Best-effort authenticated service diagnostics from '+new Date(d.reliabilityStartedAt).toISOString()+'. Missing milestones are unknown, not proof of failure. Counts use sessions created in this IST period.':'Reliability instrumentation was not present for this period. Browser/audio milestones are unavailable.',startedAt:d.reliabilityStartedAt??null,averageDurationSeconds:durations.length?durations.reduce((a,b)=>a+b,0)/durations.length:null,durationSamples:durations.length,medianFirstAudioSeconds:median(audio),audioSamples:audio.length,reconnectSuccessPercent:result.reconnectSessions?100*result.reconnected/result.reconnectSessions:null,reportSuccessPercent:result.reportRequested?100*result.reportGenerated/result.reportRequested:null};
}
// Same landing cohort throughout; each row is independent milestone coverage.
// This accommodates preparation-before-login and returning sessions honestly.
export function acquisitionJourney(d,r,{finished,purchases}){
 const internal=new Set(d.internal),eligible=id=>r.internal||!internal.has(id),rejected=new Set(d.links.filter(l=>!eligible(l.owner_id)).map(l=>l.visit_id));
 const visits=d.visits.filter(v=>!rejected.has(v.id)),sets=new Map(),add=(k,id)=>{if(!sets.has(k))sets.set(k,new Set());sets.get(k).add(id);};
 const linkFor=(owner,at)=>visits.filter(v=>ms(v.started_at)<=ms(at)&&d.links.some(l=>l.visit_id===v.id&&l.owner_id===owner&&ms(l.expires_at)>ms(at))).sort((a,b)=>ms(b.started_at)-ms(a.started_at))[0];
 for(const v of visits){add('landing',v.id);for(const e of d.events.filter(e=>e.visit_id===v.id))add(e.kind,v.id);const l=d.links.find(l=>l.visit_id===v.id);if(l&&l.auth_session_hash!=='existing-session')add('authenticated',v.id);}
 for(const e of d.reliability||[]){if(!eligible(e.owner_id))continue;const v=linkFor(e.owner_id,e.occurred_at);if(v)add(e.kind,v.id);}
 for(const c of d.calls){if(!eligible(c.owner_id))continue;const v=linkFor(c.owner_id,c.started_at);if(v)add('allocated',v.id);}
 for(const f of finished){const v=linkFor(f.user_id,f.at);if(v){add('completed',v.id);if(f.plan!=='free_trial')add('paid_completed',v.id);}}
 for(const p of purchases.filter(p=>p.verified&&eligible(p.user_id))){const v=linkFor(p.user_id,p.capture);if(v)add('captured',v.id);}
 const rows=[['Landing visits','landing'],['Practice button clicked','practice_cta'],['Sign-in initiated','signin_intent'],['Authentication successful','authenticated'],['Preparation opened','preparation'],['Audio setup completed','audio_setup_completed'],['Provider call allocated','allocated'],['Candidate speech detected','candidate_speech'],['Interview completed','completed'],['Report displayed','report_displayed'],['Checkout opened','checkout_opened'],['Payment captured','captured'],['Paid interview completed','paid_completed']];
 const browserKinds=new Set(['audio_setup_completed','candidate_speech','report_displayed']);
 return {label:'Coverage of the same consenting landing-visit cohort. One conversion is assigned to its latest eligible linked visit. Rows are not a forced sequence: sign-in may occur after preparation; returning accounts may already be signed in.',rows:rows.map(([label,key])=>{const count=browserKinds.has(key)&&!d.reliabilityStartedAt?null:sets.get(key)?.size||0;return{label,count,denominator:visits.length,ratePercent:count!=null&&visits.length?100*count/visits.length:null,notObserved:count==null?null:visits.length-count};})};
}
