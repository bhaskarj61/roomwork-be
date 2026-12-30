import {createHash} from 'node:crypto';
import {readSessionCookie} from '../application/auth-service.js';
export class GrowthStore {
 constructor(pool){this.pool=pool;this.busy=0;this.cleanupAt=0;}
 async run(fn,{read=false}={}){if(!this.pool||this.busy>=1)throw Object.assign(new Error('Measurement is temporarily unavailable.'),{statusCode:503});this.busy++;let c;try{c=await this.pool.connect();await c.query(read?'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY':'BEGIN');await c.query("SET LOCAL statement_timeout='1800ms'");await c.query("SET LOCAL lock_timeout='100ms'");const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c?.query('ROLLBACK').catch(()=>{});throw e;}finally{c?.release();this.busy--;}}
 async ingest(b){return this.run(async c=>{
  const old=(await c.query('SELECT id FROM growth_browsers WHERE id=$1 AND expires_at>now()',[b.browser])).rows[0];
  if(!old){const expired=(await c.query('SELECT id FROM growth_browsers WHERE id=$1',[b.browser])).rows[0];if(expired)throw Object.assign(new Error('Measurement identifier expired.'),{statusCode:409});await c.query("INSERT INTO growth_browsers(id,expires_at,first_channel,latest_channel,first_page,campaign,medium) VALUES($1,now()+interval '90 days',$2,$2,$3,$4,$5) ON CONFLICT DO NOTHING",[b.browser,b.channel,b.page,b.campaign,b.medium]);}
  const v=(await c.query('SELECT browser_id,last_at,channel,page,campaign,medium FROM growth_visits WHERE id=$1',[b.visit])).rows[0];
  if(v&&(v.browser_id!==b.browser||Date.now()-Number(v.last_at)>1800000||['channel','page','campaign','medium'].some(k=>v[k]!==b[k])))throw Object.assign(new Error('Measurement visit expired.'),{statusCode:409});
  await c.query('INSERT INTO growth_visits(id,browser_id,channel,page,campaign,medium) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO UPDATE SET last_at=now()',[b.visit,b.browser,b.channel,b.page,b.campaign,b.medium]);
  // Acquisition can change only at the start of a new visit, never on auth/internal navigation.
  if(!v&&!['direct','unknown'].includes(b.channel))await c.query('UPDATE growth_browsers SET latest_channel=$2 WHERE id=$1',[b.browser,b.channel]);
  for(const e of b.events)await c.query('INSERT INTO growth_events(id,browser_id,visit_id,kind,page,action,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[e.id,b.browser,b.visit,e.kind,e.page,e.action??null,new Date(e.at)]);
  if(Date.now()>this.cleanupAt){await c.query('DELETE FROM growth_browsers WHERE id IN (SELECT id FROM growth_browsers WHERE expires_at<now() LIMIT 250)');await c.query('DELETE FROM growth_acquisitions WHERE owner_id IN (SELECT owner_id FROM growth_acquisitions WHERE expires_at<now() LIMIT 250)');await c.query('DELETE FROM growth_owner_links WHERE visit_id IN (SELECT visit_id FROM growth_owner_links WHERE expires_at<now() LIMIT 250)');this.cleanupAt=Date.now()+3600000;}
  return {accepted:true};
 });}
 async withdraw(browser){return this.run(async c=>{await c.query('DELETE FROM growth_browsers WHERE id=$1',[browser]);return {deleted:true};});}
 async unlink(owner){return this.run(async c=>{await c.query('DELETE FROM growth_owner_links WHERE owner_id=$1',[owner]);await c.query('DELETE FROM growth_acquisitions WHERE owner_id=$1',[owner]);});}
 async link(b,req){return this.run(async c=>{
  const visit=(await c.query('SELECT v.started_at,v.browser_id,b.expires_at FROM growth_visits v JOIN growth_browsers b ON b.id=v.browser_id WHERE v.id=$1 AND b.id=$2 AND b.expires_at>now() AND v.last_at>now()-interval \'30 minutes\'',[b.visit,b.browser])).rows[0];if(!visit)return {linked:false};
  const existing=(await c.query('SELECT owner_id FROM growth_owner_links WHERE visit_id=$1',[b.visit])).rows[0];if(existing&&existing.owner_id!==req.user.id)throw Object.assign(new Error('Measurement visit belongs to another account. Rotate the optional identifier.'),{statusCode:409});
  const token=createHash('sha256').update(readSessionCookie(req)).digest('hex');
  const session=(await c.query('SELECT s.created_at,u.created_at AS account_at,u.google_sub FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND s.expires_at>now()',[token,req.user.id])).rows[0];if(!session)return {linked:false};
  // This records a consented authenticated visit; sign-in is counted only if this session actually began in it.
  const original=(await c.query("SELECT v.id,v.started_at FROM growth_visits v LEFT JOIN growth_owner_links l ON l.visit_id=v.id WHERE v.browser_id=$1 AND v.started_at<=$2 AND (l.owner_id IS NULL OR l.owner_id=$3) ORDER BY v.started_at LIMIT 1",[visit.browser_id,session.account_at,req.user.id])).rows[0];
  const signin=Number(session.created_at)>=Number(visit.started_at),isNew=Boolean(session.google_sub)&&Boolean(original)&&Number(session.account_at)>=Number(visit.started_at)&&Number(session.created_at)>=Number(session.account_at),kind=isNew?'new':'returning';
  const hash=createHash('sha256').update('growth-session:'+token).digest('hex');
  await c.query("INSERT INTO growth_owner_links(visit_id,owner_id,expires_at,signin_kind,auth_session_hash) VALUES($1,$2,now()+interval '30 days',$3,$4) ON CONFLICT(visit_id) DO UPDATE SET signin_kind=excluded.signin_kind,auth_session_hash=excluded.auth_session_hash WHERE growth_owner_links.owner_id=excluded.owner_id AND growth_owner_links.auth_session_hash='existing-session' AND excluded.auth_session_hash<>'existing-session'",[b.visit,req.user.id,kind,signin?hash:'existing-session']);
  // Only an account created AFTER this consented server-received visit is eligible.
  // ON CONFLICT preserves its original source across direct returns and later campaigns.
  if(isNew)await c.query("INSERT INTO growth_acquisitions(owner_id,visit_id,registered_at,expires_at) VALUES($1,$2,$3,LEAST($4::timestamptz,now()+interval '30 days')) ON CONFLICT(owner_id) DO NOTHING",[req.user.id,original.id,session.account_at,visit.expires_at]);return {linked:true};
 });}
 async adStats(b){return this.run(async c=>{await c.query('INSERT INTO growth_ad_daily(campaign,reporting_date,spend_paise,impressions,clicks) VALUES($1,$2,$3,$4,$5) ON CONFLICT(campaign,reporting_date) DO UPDATE SET spend_paise=excluded.spend_paise,impressions=excluded.impressions,clicks=excluded.clicks,recorded_at=now()',[b.campaign,b.date,b.spendPaise,b.impressions,b.clicks]);return {saved:true};});}
 async costs(b){return this.run(async c=>{const overlap=(await c.query('SELECT 1 FROM growth_cost_periods WHERE start_date<=$2 AND end_date>=$1 AND NOT(start_date=$1 AND end_date=$2)',[b.start,b.end])).rows.length;if(overlap)throw Object.assign(new Error('Cost periods must not overlap. Edit the existing period instead.'),{statusCode:409});await c.query('INSERT INTO growth_cost_periods(start_date,end_date,ai_paise,fees_paise,ai_usd_cents,inr_per_usd) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(start_date,end_date) DO UPDATE SET ai_paise=excluded.ai_paise,fees_paise=excluded.fees_paise,ai_usd_cents=excluded.ai_usd_cents,inr_per_usd=excluded.inr_per_usd,recorded_at=now()',[b.start,b.end,b.aiPaise,b.feesPaise,b.aiUsdCents??null,b.inrPerUsd??null]);return {saved:true};});}
 async read(r,adminEmails,service){return this.run(async c=>{
  const query=async(sql,args=[])=>{const rows=(await c.query(sql+' LIMIT 50001',args)).rows;if(rows.length>50000)throw Object.assign(new Error('This period is too large. Choose a shorter range.'),{statusCode:422});return rows;};
  const internal=await query('SELECT id FROM users WHERE lower(email)=ANY($1::text[]) OR email LIKE $2',[adminEmails,'%@example.test']);
  const users=await query('SELECT id,created_at FROM users WHERE google_sub IS NOT NULL AND created_at<$1',[r.to]);
  const reservations=await query("SELECT session_id,user_id,data->>'status' AS status,data->>'planId' AS plan,data->>'consumedAt' AS consumed_at,data->'reportCompletion'->>'state' AS report_state,data->'reportCompletion'->>'settledAt' AS settled_at,data->'reportRecovery'->>'state' AS recovery_state,data->'reportRecovery'->>'committedAt' AS recovered_at FROM credit_reservations");
  const admissions=await query('SELECT session_id,owner_id,kind,created_at,setup_expires_at,closed_at FROM ai_admissions WHERE created_at<$1',[r.to]);
  const operations=await query("SELECT id,session_id,owner_id,kind,state,created_at,provider_usage FROM ai_operations WHERE created_at>=$1 AND created_at<$2",[r.from,r.to]);
  const calls=await query("SELECT session_id,owner_id,min(created_at) AS started_at FROM ai_operations WHERE kind='call' AND state='completed' AND created_at<$1 GROUP BY session_id,owner_id",[r.to]);
  // Historical free cohorts need purchases made after the selected cash period.
  const observationEnd=new Date(Math.max(Date.now(),Date.parse(r.to))).toISOString();
  const purchases=await query('SELECT id,user_id,created_at,data FROM live_payment_purchases WHERE staging_id=$1 AND created_at<$2',[service,observationEnd]);
  const ledger=await query("SELECT user_id,data,recorded_at FROM credit_ledger WHERE data->>'event' IN ('live_payment_granted','live_payment_refunded') AND recorded_at<$1",[observationEnd]);
  const refunds=await query("SELECT refund_id,min(received_at) AS confirmed_at FROM live_payment_events WHERE processed=true AND refund_id IS NOT NULL AND receiver_scope=$1 GROUP BY refund_id",[service]);
  const browsers=await query('SELECT id,created_at,first_channel,latest_channel FROM growth_browsers WHERE expires_at>now()');
  const visits=await query('SELECT id,browser_id,started_at,channel,page,campaign FROM growth_visits WHERE started_at>=$1 AND started_at<$2',[r.from,r.to]);
  const events=await query('SELECT visit_id,kind,occurred_at FROM growth_events WHERE occurred_at>=$1 AND occurred_at<$2',[r.from,r.to]);
  const links=await query('SELECT visit_id,owner_id,linked_at,expires_at,signin_kind,auth_session_hash FROM growth_owner_links WHERE expires_at>now()');
  // Acquisition cohorts use the original visit's IST landing date. Subsequent
  // outcomes are observed through seven days after verified account creation.
  const acquisitions=await query("SELECT a.owner_id,a.visit_id,a.registered_at FROM growth_acquisitions a JOIN growth_visits v ON v.id=a.visit_id JOIN growth_browsers b ON b.id=v.browser_id WHERE v.started_at>=$1 AND v.started_at<$2 AND a.expires_at>now() AND b.expires_at>now()",[r.from,r.to]);
  const cohortSql=" FROM growth_acquisitions a JOIN growth_visits v ON v.id=a.visit_id JOIN growth_browsers b ON b.id=v.browser_id WHERE v.started_at>=$1 AND v.started_at<$2 AND a.expires_at>now() AND b.expires_at>now()";
  const acquisitionCalls=await query("SELECT o.session_id,o.owner_id,min(o.created_at) AS started_at FROM ai_operations o JOIN (SELECT a.owner_id,a.registered_at"+cohortSql+") a ON a.owner_id=o.owner_id WHERE o.kind='call' AND o.state='completed' AND o.created_at>=a.registered_at AND o.created_at<a.registered_at+interval '7 days' AND o.created_at<$3 GROUP BY o.session_id,o.owner_id",[r.from,r.to,observationEnd]);
  const acquisitionEvents=await query("SELECT e.visit_id,e.kind,e.occurred_at,a.owner_id FROM growth_events e JOIN growth_owner_links l ON l.visit_id=e.visit_id JOIN (SELECT a.owner_id,a.registered_at"+cohortSql+") a ON a.owner_id=l.owner_id WHERE l.expires_at>now() AND e.occurred_at>=a.registered_at AND e.occurred_at<a.registered_at+interval '7 days' AND e.occurred_at<$3",[r.from,r.to,observationEnd]);
  const registrationLinks=await query('SELECT owner_id FROM growth_acquisitions WHERE registered_at>=$1 AND registered_at<$2 AND expires_at>now()',[r.from,r.to]);
  const adStats=await query('SELECT campaign,reporting_date::text AS date,spend_paise,impressions,clicks FROM growth_ad_daily WHERE reporting_date>=$1 AND reporting_date<=$2',[r.start,r.end]);
  const costs=await query('SELECT start_date::text,end_date::text,ai_paise,fees_paise,ai_usd_cents,inr_per_usd FROM growth_cost_periods WHERE start_date>=$1 AND end_date<=$2',[r.start,r.end]);
  const reliability=await query("SELECT owner_id,scope,session_id,kind,occurred_at,source FROM interview_reliability WHERE received_at>=now()-interval '30 days' AND ((occurred_at>=$1 AND occurred_at<$2) OR session_id IN (SELECT session_id FROM ai_admissions WHERE created_at>=$1 AND created_at<$2))",[r.from,r.to]);
  const reliabilityStartedAt=(await c.query("SELECT value FROM growth_metadata WHERE key='reliability_started_at'")).rows[0]?.value;
  const started=(await c.query("SELECT value FROM growth_metadata WHERE key='tracking_started_at'")).rows[0]?.value;
  return {internal:internal.map(x=>x.id),users,reservations,admissions,operations,calls,purchases,ledger,refunds,browsers,visits,events,links,costs,acquisitions,acquisitionCalls,acquisitionEvents,adStats,registrationLinks,reliability,reliabilityStartedAt,trackingStartedAt:started};
 },{read:true});}
}
