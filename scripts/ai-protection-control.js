import {readProductionRuntime} from '../src/production/runtime.js';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {AiProtection} from '../src/ai-protection/store.js';
const beta=readProductionRuntime();if(!beta.enabled)throw Error('Explicit production identity required.');
const operation=process.argv[2];if(!['status','pause','resume'].includes(operation))throw Error('Use status, pause or resume.');
const pool=createDatabasePool();try{
 if((await pool.query('SELECT current_database() AS name')).rows[0]?.name!==beta.databaseName)throw Error('Database identity mismatch.');
 if(operation!=='status')await pool.query('UPDATE ai_runtime_control SET new_billable=$1 WHERE singleton=true',[operation==='resume']);
 const guard=new AiProtection(pool);const status=await guard.status();delete status.watchdogHealthy;
 status.unresolvedCalls=(await pool.query("SELECT state,count(*)::int AS count FROM ai_calls WHERE state<>'closed' GROUP BY state")).rows;
 console.log(JSON.stringify(status,null,2));
}finally{await pool.end();}
