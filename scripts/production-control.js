import {readProductionRuntime} from '../src/production/runtime.js';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {readLivePaymentConfig} from '../src/payments/live-config.js';
import {PostgresLivePaymentRepository} from '../src/payments/live-repository.js';
const beta=readProductionRuntime();if(!beta.enabled)throw Error('Explicit production identity required.');
const operation=process.argv[2];if(!['pause','resume','pause-orders','resume-orders','status'].includes(operation))throw Error('Use pause, resume, pause-orders, resume-orders or status.');
const pool=createDatabasePool();try{
 if((await pool.query('SELECT current_database() AS name')).rows[0]?.name!==beta.databaseName)throw Error('Production database identity mismatch.');
 if(operation==='resume'&&!beta.startsApproved)throw Error('Final approval for new starts is not configured.');
 if(['pause','resume'].includes(operation))await pool.query('UPDATE production_beta_control SET new_starts=$1 WHERE singleton=true',[operation==='resume']);
 const live=readLivePaymentConfig(),orders=new PostgresLivePaymentRepository(pool,process.env.ROOMWORK_PRODUCTION_SERVICE_ID);
 // Existing purchase processing never depends on this new-order switch.
 if(operation==='resume-orders'&&!live.enabled)throw Error('Separate Live checkout approval is required.');
 if(operation==='pause-orders'||operation==='resume-orders')await orders.pauseOrders(operation==='pause-orders');
 const control=(await pool.query('SELECT new_starts FROM production_beta_control WHERE singleton=true')).rows[0];
 const counts=(await pool.query(`SELECT count(*) FILTER (WHERE data->>'status'='reserved' AND (data->>'expiresAt')::timestamptz>now())::int AS reserved,
  count(*) FILTER (WHERE data->'reportCompletion'->>'state'='pending')::int AS pending FROM credit_reservations`)).rows[0];
 const paymentCounts=(await pool.query(`SELECT count(*) FILTER (WHERE data->>'status' IN ('creating','creation_uncertain','created','pending','refund_pending'))::int AS outstanding_orders FROM live_payment_purchases`)).rows[0];
 const newOrders=live.enabled&&!live.paused&&!await orders.ordersPaused();
 console.log({newStarts:beta.startsApproved&&control?.new_starts===true,newOrders,publicInterviews:beta.publicAccess,publicCheckout:live.enabled&&live.publicAccess,...counts,...paymentCounts,drained:!control?.new_starts&&!newOrders&&counts.reserved===0&&counts.pending===0&&paymentCounts.outstanding_orders===0});
}finally{await pool.end();}
