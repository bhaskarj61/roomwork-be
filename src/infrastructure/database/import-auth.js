const importName='auth-json-v1';
const fail=()=>new Error('Authentication import conflict. No changes were committed; inspect the source data before retrying.');
export async function importAuthData(pool,data){
  if(!Array.isArray(data.users)||!Array.isArray(data.sessions))throw fail();
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7286402)');
    const done=await client.query('SELECT counts FROM data_imports WHERE name=$1',[importName]);
    if(done.rowCount){await client.query('COMMIT');return {alreadyImported:true,...done.rows[0].counts};}
    const counts={users:0,sessions:0,challenges:0};
    for(const u of data.users){
      if(typeof u.id!=='string'||!u.id||typeof u.email!=='string'||!u.email)throw fail();
      await client.query('INSERT INTO users(id,email,google_sub,password_hash,password_salt,created_at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING',[u.id,u.email,u.googleSub??null,u.passwordHash??null,u.passwordSalt??null,u.createdAt]);
      const {rows:[saved]}=await client.query('SELECT email,google_sub,password_hash,password_salt FROM users WHERE id=$1',[u.id]);
      if(saved.email!==u.email||saved.google_sub!==(u.googleSub??null)||saved.password_hash!==(u.passwordHash??null)||saved.password_salt!==(u.passwordSalt??null))throw fail();
      counts.users++;
    }
    for(const s of data.sessions){
      if(Date.parse(s.expiresAt)<=Date.now())continue;
      await client.query('INSERT INTO auth_sessions(id,user_id,token_hash,expires_at,created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[s.id,s.userId,s.tokenHash,s.expiresAt,s.createdAt]);
      const {rows:[saved]}=await client.query('SELECT user_id,token_hash FROM auth_sessions WHERE id=$1',[s.id]);
      if(!saved||saved.user_id!==s.userId||saved.token_hash!==s.tokenHash)throw fail();
      counts.sessions++;
    }
    for(const c of data.googleChallenges??[]){
      if(Date.parse(c.expiresAt)<=Date.now())continue;
      await client.query('INSERT INTO google_auth_challenges(nonce_hash,expires_at) VALUES ($1,$2) ON CONFLICT DO NOTHING',[c.nonceHash,c.expiresAt]);counts.challenges++;
    }
    await client.query('INSERT INTO data_imports(name,counts) VALUES ($1,$2)',[importName,counts]);
    await client.query('COMMIT');return {alreadyImported:false,...counts};
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
}
