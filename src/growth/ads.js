// First-party acquisition cohorts, separate from operational and cash-period totals.
// Inputs are bounded database rows; all joins here use maps/sets (no per-user scans).
import {adCampaigns} from './campaigns.js';
const time=v=>v?new Date(v).getTime():NaN;
const day=v=>new Date(time(v)+19800000).toISOString().slice(0,10);
const divide=(a,b,scale=1)=>a==null||b==null||b<=0?null:a/b*scale;
const empty=()=>({visits:0,registrations:0,freeCompletions:0,newBuyers:0,netRevenuePaise:0,paidCompletions:0,firstConnections:0,reports:0,pending:0,mature:0,freeEligible:0,freeBuyers:0,financialUnavailable:false,cta:0,signin:0,preparation:0,mic:0,checkout:0,purchases:0});
export function aggregateAds(d,r,{finished=[],purchases=[],money},now=Date.now()){
 const internal=new Set(d.internal||[]),eligible=id=>r.internal||!internal.has(id);
 const rejected=new Set((d.links||[]).filter(l=>!eligible(l.owner_id)).map(l=>l.visit_id));
 const visits=new Map((d.visits||[]).filter(v=>v.channel==='google_ads'&&!rejected.has(v.id)).map(v=>[v.id,v]));
 const campaigns=new Map(),landings=new Map(),total=empty();
 const group=(map,key)=>{if(!map.has(key))map.set(key,empty());return map.get(key);};
 const groups=v=>[total,group(campaigns,v.campaign||'none'),group(landings,v.page)];
 const visitEvents=new Map();for(const e of d.events||[]){if(!visitEvents.has(e.visit_id))visitEvents.set(e.visit_id,new Set());visitEvents.get(e.visit_id).add(e.kind);}
 for(const v of visits.values())for(const g of groups(v)){g.visits++;const events=visitEvents.get(v.id)||new Set();if(events.has('practice_cta'))g.cta++;if(events.has('signin_intent'))g.signin++;}
 const byOwner=new Map(),windowMs=7*86400000;
 for(const a of d.acquisitions||[]){const v=visits.get(a.visit_id),start=time(a.registered_at);if(!v||!eligible(a.owner_id)||!Number.isFinite(start)||start<time(v.started_at)||byOwner.has(a.owner_id))continue;byOwner.set(a.owner_id,{...a,v,start,end:start+windowMs,groups:groups(v),purchases:[],free:Infinity,firstPurchase:Infinity,called:new Set(),completed:new Set(),events:new Set()});for(const g of groups(v)){g.registrations++;now>=start+windowMs?g.mature++:g.pending++;}}
 const inWindow=(a,at)=>Number.isFinite(at)&&at>=a.start&&at<a.end&&at<=now;
 // Complete available verified purchase history, not only the selected cash period.
 const seenPurchases=new Set(),priorPayers=new Set();
 for(const p of purchases){if(!p.verified){const a=byOwner.get(p.user_id);if(a&&p.data?.paymentId&&['granted','refunded','manual_review'].includes(p.data.status))a.financialUnavailable=true;continue;}if(seenPurchases.has(p.id))continue;seenPurchases.add(p.id);const a=byOwner.get(p.user_id);if(!a)continue;const at=time(p.capture);if(at<a.start)priorPayers.add(p.user_id);if(inWindow(a,at)){a.purchases.push(p);const missing=(p.refunds||[]).some(f=>!Number.isFinite(time(f.at)));if(missing)a.financialUnavailable=true;const refund=(p.refunds||[]).filter(f=>time(f.at)<=now).reduce((n,f)=>n+f.amount,0);if(refund>p.data.amount)a.financialUnavailable=true;const net=Math.max(0,p.data.amount-refund);a.net=(a.net||0)+net;if(net>0)a.firstPurchase=Math.min(a.firstPurchase,at);}}
 for(const f of finished){const a=byOwner.get(f.user_id),at=time(f.at);if(!a||!inWindow(a,at)||a.completed.has(f.session_id))continue;a.completed.add(f.session_id);if(f.plan!=='free_trial')a.paidCompleted=true;if(f.plan==='free_trial')a.free=Math.min(a.free,at);}
 for(const c of d.acquisitionCalls||[]){const a=byOwner.get(c.owner_id);if(a&&inWindow(a,time(c.started_at)))a.called.add(c.session_id);}
 for(const e of d.acquisitionEvents||[]){const a=byOwner.get(e.owner_id);if(a&&inWindow(a,time(e.occurred_at)))a.events.add(e.kind);}
 for(const a of byOwner.values())for(const g of a.groups){
  if(a.called.size)g.firstConnections++;if(a.completed.size)g.reports++;if(a.paidCompleted)g.paidCompletions++;
  if(a.events.has('preparation'))g.preparation++;
  if(a.events.has('mic_check'))g.mic++;
  if(a.events.has('checkout_opened'))g.checkout++;
  if(Number.isFinite(a.free))g.freeCompletions++;
  const paid=Number.isFinite(a.firstPurchase)&&!priorPayers.has(a.owner_id);
  if(paid)g.newBuyers++;
  if(a.purchases.length)g.purchases++;
  if(a.financialUnavailable)g.financialUnavailable=true;
  if(!priorPayers.has(a.owner_id))g.netRevenuePaise+=a.net||0;
  if(now>=a.end&&Number.isFinite(a.free)&&!priorPayers.has(a.owner_id)){
   // A purchase before free completion is not a free-to-paid conversion.
   if(!a.purchases.some(p=>time(p.capture)<a.free)){g.freeEligible++;if(paid&&a.free<a.firstPurchase)g.freeBuyers++;}
  }
 }
 const days=[];for(let t=time(r.from);t<time(r.to);t+=86400000)days.push(day(new Date(t)));
 const stats=new Map();for(const row of d.adStats||[]){if(!adCampaigns.includes(row.campaign)||row.date<r.start||row.date>r.end)continue;stats.set(row.campaign+'|'+row.date,row);group(campaigns,row.campaign);}
 const cost=(campaign)=>{let spend=0,clicks=0,impressions=0,recorded=0;for(const date of days){const s=stats.get(campaign+'|'+date);if(s){spend+=Number(s.spend_paise);clicks+=Number(s.clicks);impressions+=Number(s.impressions);recorded++;}}return{partialSpendPaise:spend,partialClicks:clicks,partialImpressions:impressions,recordedDays:recorded,selectedDays:days.length,complete:recorded===days.length&&adCampaigns.includes(campaign)};};
 const metrics=(g,c)=>{const spend=c.complete?c.partialSpendPaise:null,clicks=c.complete?c.partialClicks:null,impressions=c.complete?c.partialImpressions:null,net=g.financialUnavailable?null:g.netRevenuePaise;return{...g,netRevenuePaise:net,...c,spendPaise:spend,clicks,impressions,ctr:divide(clicks,impressions,100),cpcPaise:divide(spend,clicks),registrationRate:divide(g.registrations,g.visits,100),costPerRegistrationPaise:divide(spend,g.registrations),costPerFreePaise:divide(spend,g.freeCompletions),cacPaise:divide(spend,g.newBuyers),roas:divide(net,spend),freeToPaidPercent:divide(g.freeBuyers,g.freeEligible,100)};};
 const rows=[...campaigns].map(([campaign,g])=>({campaign,...metrics(g,cost(campaign))}));
 const allCost={complete:rows.length>0&&rows.every(x=>x.complete),partialSpendPaise:rows.reduce((n,x)=>n+x.partialSpendPaise,0),partialClicks:rows.reduce((n,x)=>n+x.partialClicks,0),partialImpressions:rows.reduce((n,x)=>n+x.partialImpressions,0),recordedDays:rows.reduce((n,x)=>n+x.recordedDays,0),selectedDays:days.length*rows.length};
 const top=metrics(total,allCost);top.uniqueBrowsers=new Set([...visits.values()].map(v=>v.browser_id)).size;top.estimatedGstPaise=top.spendPaise==null?null:Math.round(top.spendPaise*0.18);const countKeys=[['Campaign-tagged landing visits','visits'],['Practice CTA clicked','cta'],['Google sign-in intent','signin'],['Verified new Google accounts','registrations'],['Interview preparation','preparation'],['Microphone check reached','mic'],['Provider call allocated','firstConnections'],['Completed free interview','freeCompletions'],['Report ready','reports'],['Checkout opened','checkout'],['Verified purchasers','purchases'],['Completed paid interviews','paidCompletions']];
 return{...top,campaigns:rows,landings:[...landings].map(([landing,g])=>({landing,visits:g.visits,registrations:g.registrations,freeCompletions:g.freeCompletions,newBuyers:g.newBuyers})),stats:[...stats.values()].map(s=>({...s,spend_paise:Number(s.spend_paise),clicks:Number(s.clicks),impressions:Number(s.impressions)})),funnel:countKeys.map(([label,key])=>({label,count:total[key],ofVisitsPercent:divide(total[key],total.visits,100)})),unattributedVisits:Math.max(0,total.visits-total.registrations),overallContributionAfterAdsPaise:money?.contributionPaise!=null&&allCost.complete?money.contributionPaise-allCost.partialSpendPaise:null,
 model:'Original consented landing visit, counted by its IST landing date. A new verified Google account is attributed once; outcomes follow that account for seven days after registration, including direct returns. Cohorts with fewer than seven days are pending. Outcome steps are unique accounts; reconnects and repeated interviews do not inflate them. Step rates compare with measured visits, not a sequential drop-off claim.',
 coverage:'Consent-dependent first-party measurement can undercount traffic. Registrations without a reliable original link remain unattributed. Anonymous internal visits cannot be identified until linked. Acquisition links expire after 30 days (or earlier browser expiry/withdrawal/deletion); no historical attribution is reconstructed. Financial outcomes use verified captures and confirmed refunds as of this report.',
 spendCoverage:allCost.complete?'Complete actual statistics for every selected campaign/day.':'Actual statistics are missing for one or more campaign/days. Partial totals are shown separately; cost metrics are unavailable. Record explicit zero for days with no advertising.',
 nativeAdsIntegration:false};
}
