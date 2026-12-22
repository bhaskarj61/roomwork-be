import {paymentError} from './config.js';import {starterOffer} from './catalog.js';
export function readLivePaymentConfig(env=process.env){
 if((env.ROOMWORK_PAYMENTS_MODE||'off')!=='live')return Object.freeze({enabled:false,mode:'off',offers:[],testers:[]});
 const block=m=>{throw paymentError('Live checkout blocked: '+m,503);};
 if(env.NODE_ENV!=='production'||env.ROOMWORK_ENVIRONMENT!=='production'||env.ROOMWORK_LIVE_CHECKOUT_APPROVED!=='true')block('separate Live approval is required.');
 if(env.WEB_ORIGIN!=='https://interviewkite.com'||env.ROOMWORK_API_ORIGIN!==env.WEB_ORIGIN)block('canonical origin is required.');
 if(env.ROOMWORK_PRODUCTION_DATABASE_ISOLATED!=='true'||!/^roomwork_production[a-z0-9_]*$/.test(env.ROOMWORK_PRODUCTION_DATABASE_NAME||'')||['AUTH_STORAGE','PLAN_STORAGE','READINESS_STORAGE'].some(k=>env[k]!=='postgres'))block('isolated production PostgreSQL is required.');
 const keyId=env.RAZORPAY_LIVE_KEY_ID||'',keySecret=env.RAZORPAY_LIVE_KEY_SECRET||'',webhookSecret=env.RAZORPAY_LIVE_WEBHOOK_SECRET||'',merchantId=env.RAZORPAY_LIVE_MERCHANT_ID||'';
 if(!/^rzp_live_[A-Za-z0-9]{6,80}$/.test(keyId)||!keySecret||!webhookSecret||keySecret===webhookSecret||!/^acc_[A-Za-z0-9]{4,100}$/.test(merchantId))block('dedicated Live API, webhook and merchant identity are required.');
 const testers=(env.ROOMWORK_LIVE_TESTER_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean),publicAccess=env.ROOMWORK_PUBLIC_CHECKOUT_APPROVED==='true';
 if(!publicAccess&&!testers.length)block('approved checkout testers are required.');
 return Object.freeze({enabled:true,mode:'live',paused:env.ROOMWORK_LIVE_ORDERS_PAUSED!=='false',stagingId:env.ROOMWORK_PRODUCTION_SERVICE_ID,databaseName:env.ROOMWORK_PRODUCTION_DATABASE_NAME,keyId,keySecret,webhookSecret,merchantId,testers,publicAccess,offers:starterOffer()});
}
export async function verifyLivePaymentDatabase(pool,c){if(!c.enabled)return;if(!pool||(await pool.query('SELECT current_database() AS name')).rows[0]?.name!==c.databaseName)throw paymentError('Live database identity mismatch.',503);await pool.query('SELECT id FROM live_payment_purchases LIMIT 0');await pool.query('SELECT event_id FROM live_payment_events LIMIT 0');await pool.query('SELECT staging_id FROM live_payment_runtime LIMIT 0');}
