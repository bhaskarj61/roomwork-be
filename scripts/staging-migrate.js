import {pathToFileURL} from 'node:url';
import {readStagingRuntime} from '../src/staging/runtime.js';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';

/** Additive migrations only, after confirming the isolated staging database. */
export async function migratePrivateStaging(pool,env=process.env,migrate=migrateDatabase){
 const stage=readStagingRuntime(env);
 if(!stage.enabled)throw new Error('This command is restricted to private staging.');
 const configured=new URL(env.DATABASE_URL);
 if(decodeURIComponent(configured.pathname.slice(1))!==stage.databaseName)throw new Error('Staging database URL identity mismatch.');
 const actual=await pool.query('SELECT current_database() AS name');
 if(actual.rows[0]?.name!==stage.databaseName)throw new Error('Connected staging database identity mismatch.');
 return migrate(pool);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let pool;
 try{
  // Validate configuration before opening any database connection.
  const stage=readStagingRuntime();
  if(!stage.enabled)throw new Error('Private staging is not configured.');
  pool=createDatabasePool();
  const applied=await migratePrivateStaging(pool);
  console.log(JSON.stringify({event:'staging_migrations_ready',database:stage.databaseName,applied}));
 }catch{console.error('Private staging migration refused or failed; no credentials logged.');process.exitCode=1;}
 finally{if(pool)await pool.end();}
}
