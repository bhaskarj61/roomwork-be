// Operator-only staging command. No HTTP endpoint and no process restart.
import {createDatabasePool} from '../infrastructure/database/pool.js';
import {readPaymentConfig,verifyPaymentDatabase} from './config.js';
import {PostgresPaymentRepository} from './repository.js';
const command=process.argv[2];
if(!['pause','resume'].includes(command))throw Error('Usage: node --env-file=STAGING_ENV src/payments/pause-orders.js pause|resume');
const config=readPaymentConfig();if(!config.enabled)throw Error('Verified Test configuration is required.');
const pool=createDatabasePool();
try{await verifyPaymentDatabase(pool,config);await new PostgresPaymentRepository(pool,config.stagingId).pauseOrders(command==='pause');console.log(command==='pause'?'New Test orders paused. Existing verification and reconciliation remain available.':'New Test orders resumed for the configured staging testers.');}finally{await pool.end();}
