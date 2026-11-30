import {readFile,writeFile} from 'node:fs/promises';
import {config} from '../src/config.js';
import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {importAuthData} from '../src/infrastructure/database/import-auth.js';
const pool=createDatabasePool();
try{
  const source=await readFile(config.authStorePath,'utf8');
  // Private backup alongside the ignored original; never print account/session data.
  await writeFile(`${config.authStorePath}.pre-postgres-backup`,source,{mode:0o600,flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;});
  const result=await importAuthData(pool,JSON.parse(source));
  console.log(`${result.alreadyImported?'Previously imported':'Imported'}: ${result.users} accounts, ${result.sessions} unexpired sessions. Original JSON retained.`);
}catch(error){console.error(`Authentication import failed (${error.code??'validation error'}). Original JSON was not changed.`);process.exitCode=1;}
finally{await pool.end();}
