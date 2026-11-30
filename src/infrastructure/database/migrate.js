import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';

export async function migrateDatabase(pool, directory=new URL('../../../migrations/',import.meta.url)) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize migrations across API/CLI processes, with rollback on failure.
    await client.query('SELECT pg_advisory_xact_lock(7286401)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    const applied=[];
    for(const name of (await readdir(directory)).filter(n=>/^\d+_[a-z0-9_]+\.sql$/.test(n)).sort()) {
      const sql=await readFile(new URL(name,directory),'utf8');
      const checksum=createHash('sha256').update(sql).digest('hex');
      const existing=await client.query('SELECT checksum FROM schema_migrations WHERE name=$1',[name]);
      if(existing.rowCount){if(existing.rows[0].checksum!==checksum)throw new Error('An applied migration was modified. Create a new migration instead.');continue;}
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(name,checksum) VALUES ($1,$2)',[name,checksum]);
      applied.push(name);
    }
    await client.query('COMMIT');return applied;
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
}
