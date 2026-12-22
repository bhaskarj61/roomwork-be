// Explicit operator command, never called by staging or normal startup.
import {pathToFileURL} from 'node:url';
import {readProductionRuntime} from '../src/production/runtime.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
export async function prepareProductionDatabase(pool,env=process.env){
 const beta=readProductionRuntime(env);if(!beta.enabled)throw Error('Explicit production identity required.');
 if((await pool.query('SELECT current_database() AS name')).rows[0]?.name!==beta.databaseName)throw Error('Production database identity mismatch.');
 return [...await migrateDatabase(pool),...await migrateDatabase(pool,new URL('../production-migrations/',import.meta.url))];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const pool=createDatabasePool();try{console.log({applied:await prepareProductionDatabase(pool)});}finally{await pool.end();}}
