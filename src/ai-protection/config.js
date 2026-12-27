export const capacityMessages=Object.freeze({free:"Today's free interview slots are full. Please try again tomorrow.",busy:'All interview rooms are currently busy. Please try again shortly.',paid:'Your interview credit is safe. Please try again shortly.',unavailable:'Interviews are temporarily unavailable. Your allowance is safe. Please try again shortly.'});
export const protectionError=(code,message=capacityMessages.unavailable,statusCode=503)=>Object.assign(new Error(message),{code,statusCode});
export function readAiProtection(env=process.env){
 const integer=(key,fallback,min,max)=>{const raw=env[key]??String(fallback);if(!/^\d+$/.test(raw)||Number(raw)<min||Number(raw)>max)throw Error(`${key} must be an integer between ${min} and ${max}.`);return Number(raw);};
 const limits={freeDaily:integer('ROOMWORK_AI_FREE_DAILY',20,0,1000),paidDaily:integer('ROOMWORK_AI_PAID_DAILY',10,0,1000),concurrent:integer('ROOMWORK_AI_CONCURRENT',3,1,20),paidReserved:integer('ROOMWORK_AI_PAID_RESERVED',1,1,20),connections:integer('ROOMWORK_AI_CONNECTION_ATTEMPTS',2,1,3),reports:integer('ROOMWORK_AI_REPORT_ATTEMPTS',2,1,2),samplesDaily:integer('ROOMWORK_AI_SAMPLE_GENERATIONS_DAILY',2,1,10)};
 if(limits.paidReserved>limits.concurrent)throw Error('Paid reserved capacity exceeds total capacity.');
 return Object.freeze(limits);
}
export const istDay=now=>new Date(Number(now)+19800000).toISOString().slice(0,10);
