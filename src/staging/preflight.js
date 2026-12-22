/** Read-only staging preflight. Does not create resources, migrate, or start a server. */
export function stagingPreflight(env) {
 const issues=[];
 const required=['ROOMWORK_STAGING_PROJECT_ID','ROOMWORK_STAGING_ENVIRONMENT_ID','ROOMWORK_STAGING_WEB_SERVICE_ID','ROOMWORK_STAGING_API_SERVICE_ID','ROOMWORK_STAGING_TESTER_EMAILS','ROOMWORK_PAYMENT_DATABASE_NAME','WEB_ORIGIN','ROOMWORK_API_ORIGIN','GOOGLE_CLIENT_ID','DATABASE_URL','ROOMWORK_STAGING_ACCESS_CONTROL','ROOMWORK_STAGING_SINGLE_INSTANCE'];
 for(const name of required)if(!env[name])issues.push(`${name} is missing`);
 if(env.ROOMWORK_ENVIRONMENT!=='staging')issues.push('ROOMWORK_ENVIRONMENT must identify staging');
 if(env.NODE_ENV==='production')issues.push('Existing production startup guard must remain intact');
 if(['ROOMWORK_PHASE1A','ROOMWORK_PHASE1B','ROOMWORK_PHASE1C'].some(k=>env[k]==='true'))issues.push('Experimental interviews must remain disabled');
 if(!['AUTH_STORAGE','PLAN_STORAGE','READINESS_STORAGE'].every(k=>env[k]==='postgres'))issues.push('All account stores must use PostgreSQL');
 if(env.ROOMWORK_PAYMENT_DATABASE_ISOLATED!=='true')issues.push('Database isolation must be verified');
 if(env.ROOMWORK_STAGING_SINGLE_INSTANCE!=='true')issues.push('Memory sessions need one long-running instance with no scale-to-zero');
 if(env.ROOMWORK_STAGING_ACCESS_CONTROL!=='verified')issues.push('Private UI and protected API tester access must be verified on the host');
 for(const name of ['WEB_ORIGIN','ROOMWORK_API_ORIGIN'])try{const url=new URL(env[name]);if(url.protocol!=='https:'||url.origin!==env[name]?.replace(/\/$/,''))throw Error();}catch{issues.push(`${name} must be an exact HTTPS staging origin`);}
 try{const url=new URL(env.DATABASE_URL);if(url.pathname.slice(1)!==env.ROOMWORK_PAYMENT_DATABASE_NAME)issues.push('Configured database identity mismatch');}catch{issues.push('DATABASE_URL is not configured');}
 // Environment assertions cannot authorize a deployment or establish edge access.
 // This checkout's production guard and secure-cookie selection remain protected.
 return {configurationReady:issues.length===0,deploymentReady:false,issues,releaseBlockers:['Dedicated private staging target has not been verified by this command','Existing startup guard blocks NODE_ENV=production; secure-cookie/private-access staging configuration needs verification without relaxing that guard'],checksNotEstablishedByConfiguration:['Actual hosting project/environment ownership','Deployed artifact identities and branch triggers','HTTPS and SPA deep links','Private UI/API restrictions and designated Google login','Database identity and migration rollback point','Razorpay Test dashboard identity and signed webhook delivery']};
}
