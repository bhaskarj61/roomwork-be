// Deterministic, isolated oracle. Never seeded into production.
import {range} from '../../src/growth/schema.js';
export const now=Date.parse('2026-12-28T12:00:00Z');
export const selection=range({from:'2026-12-20',to:'2026-12-20'},new Date(now));
export function fixture(){
 const d={internal:[],users:[],reservations:[],admissions:[],operations:[],calls:[],purchases:[],ledger:[],refunds:[],browsers:[],visits:[],events:[],links:[],costs:[],acquisitions:[],acquisitionCalls:[],acquisitionEvents:[],adStats:[{campaign:'ik_search_01',date:'2026-12-20',spend_paise:50000,impressions:2000,clicks:100}]};
 for(let i=0;i<80;i++){d.visits.push({id:'v'+i,browser_id:'b'+i,started_at:'2026-12-20T00:00:00Z',channel:'google_ads',campaign:'ik_search_01',page:i%2?'/':'/frontend-mock-interview'});d.events.push(...['page_view','practice_cta','signin_intent'].map(kind=>({visit_id:'v'+i,kind,occurred_at:'2026-12-20T00:01:00Z'})));}
 for(let i=0;i<10;i++){const user_id='u'+i;d.users.push({id:user_id,created_at:'2026-12-20T00:02:00Z'});d.links.push({owner_id:user_id,visit_id:'v'+i,linked_at:'2026-12-20T00:02:00Z',expires_at:'2027-01-20',signin_kind:'new',auth_session_hash:'h'+i});d.acquisitions.push({owner_id:user_id,visit_id:'v'+i,registered_at:'2026-12-20T00:02:00Z'});d.acquisitionEvents.push(...['preparation','mic_check','checkout_opened'].map(kind=>({owner_id:user_id,visit_id:'direct-return',kind,occurred_at:'2026-12-21T00:00:00Z'})));d.acquisitionCalls.push({owner_id:user_id,session_id:'s'+i,started_at:'2026-12-21T00:01:00Z'});if(i<5)d.reservations.push({user_id,session_id:'s'+i,plan:'free_trial',status:'consumed',report_state:'completed',settled_at:'2026-12-21T00:05:00Z'});if(i<2)d.purchases.push({id:'p'+i,user_id,created_at:'2026-12-22T00:00:00Z',data:{amount:9900,currency:'INR',paymentId:'offline-'+i,status:'granted',fulfilledAt:'2026-12-22T00:00:00Z'}});}
 return d;
}
