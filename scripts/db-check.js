import {createDatabasePool} from '../src/infrastructure/database/pool.js';
const pool=createDatabasePool();
try {
  const {rows:[db]}=await pool.query('SELECT current_database() AS database, current_user AS username, version() AS version');
  // A temporary table verifies writes without touching application data.
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE roomwork_connection_check (value text) ON COMMIT DROP');
    await client.query('INSERT INTO roomwork_connection_check VALUES ($1)',['connection verified']);
    const result=await client.query('SELECT value FROM roomwork_connection_check');
    if(result.rows[0]?.value!=='connection verified') throw new Error('Write verification failed.');
    await client.query('COMMIT');
  } catch(error) { await client.query('ROLLBACK');throw error; }
  finally { client.release(); }
  console.log(`Connected to ${db.database} as ${db.username}. ${db.version.split(',')[0]}. Read/write check passed.`);
} catch(error) {
  console.error(`Database check failed (${error.code??'connection error'}). Check that PostgreSQL is running and DATABASE_URL is configured.`);
  process.exitCode=1;
} finally { await pool.end(); }
