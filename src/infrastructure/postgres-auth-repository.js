import {randomUUID} from 'node:crypto';

const userColumns='id, email, google_sub AS "googleSub", password_hash AS "passwordHash", password_salt AS "passwordSalt", created_at AS "createdAt"';
const normalize=row=>row?{...row,createdAt:row.createdAt.toISOString()}:null;

/** PostgreSQL implementation of the existing authentication storage contract. */
export class PostgresAuthRepository {
  constructor(pool){this.pool=pool;}
  async #find(column,value){const result=await this.pool.query(`SELECT ${userColumns} FROM users WHERE ${column}=$1`,[value]);return normalize(result.rows[0]);}
  findUserByEmail(email){return this.#find('email',email);}
  findUserById(id){return this.#find('id',id);}
  findUserByGoogleSub(sub){return this.#find('google_sub',sub);}
  async #insert({email,googleSub=null,passwordHash=null,passwordSalt=null}){
    const result=await this.pool.query(`INSERT INTO users(id,email,google_sub,password_hash,password_salt) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING ${userColumns}`,[randomUUID(),email,googleSub,passwordHash,passwordSalt]);
    return normalize(result.rows[0]);
  }
  createGoogleUser(identity){return this.#insert(identity);}
  createUser(user){return this.#insert(user);}
  async attachGoogleIdentity(email,sub){
    try{const result=await this.pool.query(`UPDATE users SET google_sub=$2 WHERE email=$1 AND (google_sub IS NULL OR google_sub=$2) RETURNING ${userColumns}`,[email,sub]);return normalize(result.rows[0]);}
    catch(error){if(error.code==='23505')return null;throw error;}
  }
  async createSession({userId,tokenHash,expiresAt}){
    await this.pool.query('DELETE FROM auth_sessions WHERE expires_at<=now()');
    await this.pool.query('INSERT INTO auth_sessions(id,user_id,token_hash,expires_at) VALUES ($1,$2,$3,$4)',[randomUUID(),userId,tokenHash,expiresAt]);
  }
  async createGoogleChallenge({nonceHash,expiresAt}){
    await this.pool.query('DELETE FROM google_auth_challenges WHERE expires_at<=now()');
    await this.pool.query('INSERT INTO google_auth_challenges(nonce_hash,expires_at) VALUES ($1,$2)',[nonceHash,expiresAt]);
  }
  async consumeGoogleChallenge(nonceHash){
    const result=await this.pool.query('DELETE FROM google_auth_challenges WHERE nonce_hash=$1 AND expires_at>now() RETURNING nonce_hash',[nonceHash]);
    return result.rowCount===1;
  }
  async findUserBySession(hash){
    const result=await this.pool.query('SELECT u.id,u.email FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash]);
    return result.rows[0]??null;
  }
  async deleteSession(hash){await this.pool.query('DELETE FROM auth_sessions WHERE token_hash=$1',[hash]);}
}
