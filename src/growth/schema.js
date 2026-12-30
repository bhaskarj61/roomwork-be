import {adCampaigns,acquisitionChannels,validSource} from './campaigns.js';
export const pages=['/','/frontend-mock-interview','/react-interview-practice','/backend-mock-interview','/full-stack-mock-interview','/javascript-interview-questions','/prepare','/checkout.html','/progress','/history','/report','/settings','/feedback','/admin','/privacy','/terms','/refunds','/delivery','/contact'];
export const channels=acquisitionChannels;
export const kinds=['page_view','practice_cta','signin_intent','preparation','mic_check','plans_view','checkout_opened','checkout_intent','share_intent','share_download','share_copy','referral_visit'];
export const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export const invalid=()=>Object.assign(new Error('Invalid measurement request.'),{statusCode:400});
export function validateBatch(b,now=Date.now()){
 if(!b||b.consent!==true||Object.keys(b).some(k=>!['consent','browser','visit','channel','page','campaign','medium','events'].includes(k))||!uuid(b.browser)||!uuid(b.visit)||!channels.includes(b.channel)||!pages.includes(b.page)||!validSource(b.channel,b.campaign,b.medium)||(b.channel==='google_ads'&&!pages.slice(0,6).includes(b.page))||!Array.isArray(b.events)||b.events.length<1||b.events.length>12)throw invalid();
 for(const e of b.events)if(!e||Object.keys(e).some(k=>!['id','kind','page','at','action'].includes(k))||!uuid(e.id)||!kinds.includes(e.kind)||!pages.includes(e.page)||!Number.isInteger(e.at)||e.at>now+60000||e.at<now-86400000||e.action!==undefined&&!['native','whatsapp','linkedin','download','copy'].includes(e.action))throw invalid();return b;
}
export function range(q={},now=new Date()){
 const day=new Date(now.getTime()+19800000).toISOString().slice(0,10),n=['1','7','30'].includes(q.days)?Number(q.days):7;
 const end=q.to||(q.days==='yesterday'?new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10):day),start=q.from||(q.days==='yesterday'?end:null)||new Date(Date.parse(day+'T00:00:00Z')-(n-1)*86400000).toISOString().slice(0,10);
 const valid=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||end<start||Date.parse(end)-Date.parse(start)>89*86400000||end>day)throw invalid();
 return {start,end,from:start+'T00:00:00+05:30',to:new Date(Date.parse(end+'T00:00:00+05:30')+86400000).toISOString(),internal:q.internal==='true'};
}
export function validateCosts(b){
 if(!b||Object.keys(b).some(k=>!['start','end','aiPaise','feesPaise','aiUsdCents','inrPerUsd'].includes(k)))throw invalid();range({from:b.start,to:b.end});
 for(const key of ['aiPaise','feesPaise'])if(!Number.isSafeInteger(b[key])||b[key]<0||b[key]>1000000000)throw invalid();
 if(b.aiUsdCents!=null&&(!Number.isSafeInteger(b.aiUsdCents)||b.aiUsdCents<0||!Number.isFinite(b.inrPerUsd)||b.inrPerUsd<1||b.inrPerUsd>1000||Math.abs(Math.round(b.aiUsdCents*b.inrPerUsd)-b.aiPaise)>1))throw invalid();
 if(b.aiUsdCents==null&&b.inrPerUsd!=null)throw invalid();return b;
}

export function validateAdStats(b){
 if(!b||Object.keys(b).some(k=>!['campaign','date','spendPaise','impressions','clicks'].includes(k))||!adCampaigns.includes(b.campaign)||!b.date)throw invalid();
 range({from:b.date,to:b.date});
 for(const k of ['spendPaise','impressions','clicks'])if(!Number.isSafeInteger(b[k])||b[k]<0||b[k]>1000000000)throw invalid();
 return b;
}
