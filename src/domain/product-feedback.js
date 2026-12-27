// Product feedback is independent of report saving, grading and payment settlement.
import {randomUUID} from 'node:crypto';
export const FEEDBACK_ISSUES=['Unrealistic questions','Repeated questions','Interruptions','Slow replies','Audio issues','Unclear feedback','Too short','Worked well','Other'];
export const HESITATION_REASONS=['Price','I want more free practice','Unsure what I get','Interview quality','Payment trouble','Just exploring','Other'];
export const FEEDBACK_CATEGORIES=['general','audio','questions','pacing','report','bug'];
const fail=(text,code=400)=>{throw Object.assign(new Error(text),{statusCode:code});};
export const feedbackPublic=({userId,eventId,mutations,...f})=>structuredClone(f);
export function validateFeedbackPatch(b){
 const keys=['kind','eventId','sessionId','mutationId','channel','expectedRevision','rating','issues','message','category','reason','source','realism','willingness'];
 if(!b||Object.keys(b).some(k=>!keys.includes(k))||!['experience','general','purchase'].includes(b.kind)||!['rating','details','message','reason','realism','willingness'].includes(b.channel)||typeof b.eventId!=='string'||!b.eventId||b.eventId.length>100||typeof b.mutationId!=='string'||!/^[\w-]{16,100}$/.test(b.mutationId)||!Number.isInteger(b.expectedRevision)||b.expectedRevision<0||b.expectedRevision>1000)fail('Invalid feedback request.');
 const fields={rating:['rating'],details:['issues','message'],message:['message','category'],reason:['reason'],realism:['realism'],willingness:['willingness']}[b.channel];if(['rating','issues','message','category','reason','realism','willingness'].some(k=>k in b&&!fields.includes(k)))fail('Invalid feedback fields.');
 if(b.source!==undefined&&!['report','saved-report','home','plans','prepare','progress','history','settings','feedback'].includes(b.source))fail('Invalid feedback source.');
 if(b.kind==='experience'){
  if(typeof b.sessionId!=='string'||!b.sessionId||b.sessionId.length>100||!['rating','details','realism','willingness'].includes(b.channel))fail('Choose an interview for this response.');
  if(b.eventId!=='experience:'+b.sessionId)fail('Invalid interview response identity.');
  if(b.channel==='rating'&&(!Number.isInteger(b.rating)||b.rating<1||b.rating>4||['issues','message','category','reason'].some(k=>k in b)))fail('Choose one of the four interview ratings.');
  if(['realism','willingness'].includes(b.channel)&&!(b[b.channel]===null||(b.channel==='realism'?['Yes','Somewhat','No']:['Yes','Unsure','No']).includes(b[b.channel])))fail('Choose a supported optional response.');
  if(b.channel==='details'&&('rating' in b||!Array.isArray(b.issues)||b.issues.length>9||new Set(b.issues).size!==b.issues.length||b.issues.some(x=>!FEEDBACK_ISSUES.includes(x))||b.issues.includes('Worked well')&&b.issues.length>1||typeof b.message!=='string'||b.message.length>2000||!b.issues.length&&!b.message.trim()))fail('Choose a topic or enter feedback, up to 2,000 characters.');
 }else if(b.kind==='general'){
  if(b.channel!=='message'||!FEEDBACK_CATEGORIES.includes(b.category)||typeof b.message!=='string'||!b.message.trim()||b.message.length>2000||['sessionId','rating','issues','reason'].some(k=>k in b))fail('Enter a message of up to 2,000 characters.');
 }else if(b.channel!=='reason'||b.eventId!=='purchase-hesitation'||!HESITATION_REASONS.includes(b.reason)||['sessionId','rating','issues','message','category'].some(k=>k in b))fail('Choose one reason.');
 return b;
}
export function applyFeedback(data,user,input,context={},now=new Date().toISOString()){
 validateFeedbackPatch(input);
 let row=data.feedback.find(f=>f.userId===user&&f.eventId===input.eventId);
 if(row&&row.kind!==input.kind)fail('This response identity is already in use.',409);
 if(row?.mutations?.includes(input.mutationId))return feedbackPublic(row);
 const channel=input.channel,version=row?.revisions?.[channel]??0;
 if(input.expectedRevision!==version)fail('Your feedback changed in another request. Refresh your response and try again.',409);
 if(channel==='details'&&!Number.isInteger(row?.rating))fail('Save a rating before adding details.',409);
 const recent=data.feedback.filter(f=>f.userId===user&&Date.parse(f.createdAt)>Date.parse(now)-3600000);
 if(!row&&recent.length>=10)fail('Please wait before sending more feedback.',429);
 if(row&&(row.mutations?.length??0)>=100)fail('This response has reached its update limit.',429);
 if(!row){row={id:randomUUID(),userId:user,eventId:input.eventId,kind:input.kind,status:'new',createdAt:now,revisions:{},mutations:[],internal:context.internal===true,source:input.source??(input.kind==='experience'?'report':'plans'),release:context.release??'local'};if(input.kind==='experience')Object.assign(row,{sessionId:input.sessionId,role:context.role??null,level:context.level??null,interviewType:context.interviewType??'unknown'});if(input.kind==='purchase')row.interviewType='starter';data.feedback.push(row);}
 if(channel==='rating'){row.rating=input.rating;row.ratingScale='four-point-v1';}
 if(channel==='details'){row.issues=[...input.issues];row.message=input.message.trim();}
 if(channel==='message'){row.category=input.category;row.message=input.message.trim();}
 if(channel==='reason')row.reason=input.reason;
 if(['realism','willingness'].includes(channel)){if(input[channel]===null)delete row[channel];else row[channel]=input[channel];}
 row.revisions[channel]=version+1;row.mutations.push(input.mutationId);row.updatedAt=now;
 return feedbackPublic(row);
}
export function feedbackFilters(q={},now=new Date()){
 const allowed=['version','period','kind','plan','status','internal','page','limit'];if(Object.keys(q).some(k=>!allowed.includes(k)))fail('Invalid feedback filter.');
 const period=q.period??'30',kind=q.kind??'all',plan=q.plan??'all',status=q.status??'all';
 if(!['30','7','today'].includes(period)||!['all','experience','general','purchase','legacy'].includes(kind)||!['all','free','starter','unknown'].includes(plan)||!['all','new','reviewing','resolved'].includes(status)||q.internal!==undefined&&!['true','false'].includes(q.internal))fail('Invalid feedback filter.');
 const page=Number(q.page??1),limit=Number(q.limit??20);if(!Number.isInteger(page)||page<1||page>10000||!Number.isInteger(limit)||limit<1||limit>50)fail('Invalid feedback page.');
 const to=now.toISOString(),from=period==='today'?new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())).toISOString():new Date(now.getTime()-Number(period)*86400000).toISOString();
 return {period,kind,plan,status,internal:q.internal==='true',page,limit,from,to};
}
export function matchesFeedback(r,f){return Date.parse(r.createdAt)>=Date.parse(f.from)&&Date.parse(r.createdAt)<=Date.parse(f.to)&&(f.internal||r.internal!==true)&&(f.kind==='all'||(r.kind??'legacy')===f.kind)&&(f.plan==='all'||(r.interviewType??'unknown')===f.plan)&&(f.status==='all'||r.status===f.status);}
export function feedbackSummary(rows){
 const ratings=rows.filter(r=>r.kind==='experience'&&r.ratingScale==='four-point-v1'&&Number.isInteger(r.rating)),purchases=rows.filter(r=>r.kind==='purchase'),distribution=[1,2,3,4].map(v=>ratings.filter(r=>r.rating===v).length),issues={},reasons={};
 for(const r of ratings)for(const i of r.issues??[])if(i!=='Worked well')issues[i]=(issues[i]??0)+1;
 for(const r of purchases)if(r.reason)reasons[r.reason]=(reasons[r.reason]??0)+1;
 return {total:rows.length,ratingCount:ratings.length,average:ratings.length?ratings.reduce((a,r)=>a+r.rating,0)/ratings.length:null,distribution,issues,reasons,purchaseCount:purchases.length,...optionalFeedbackSummary(rows)};
}
export const unavailableBusinessMetrics=()=>({completion:null,conversion:null,repeatPurchases:null,aiCost:null,reason:'Unavailable: verified session, purchase cohort attribution and AI usage metering are not connected to these feedback filters.'});

export function optionalFeedbackSummary(rows){
 const experience=rows.filter(r=>r.kind==='experience');
 return Object.fromEntries([['realism',['Yes','Somewhat','No']],['willingness',['Yes','Unsure','No']]].map(([key,values])=>[key,{answered:experience.filter(r=>values.includes(r[key])).length,eligible:experience.length,counts:Object.fromEntries(values.map(v=>[v,experience.filter(r=>r[key]===v).length]))}]));
}
