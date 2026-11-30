import {createDatabasePool} from '../src/infrastructure/database/pool.js';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
const pool=createDatabasePool();
try{const applied=await migrateDatabase(pool);console.log(applied.length?`Applied: ${applied.join(', ')}`:'Database migrations are current.');}
catch(error){console.error(`Migration failed (${error.code??'validation error'}). No migration changes were committed.`);process.exitCode=1;}
finally{await pool.end();}
