import test from 'node:test';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';
import {recoveryMatrix} from './report-recovery-matrix.mjs';
import assert from 'node:assert/strict';
import {PostgresPlanRepository} from '../src/infrastructure/postgres-plan-repository.js';
import {PostgresReadinessRepository} from '../src/infrastructure/postgres-readiness-repository.js';
import {SavedReportSettlement} from '../src/application/saved-report-settlement.js';
test('PostgreSQL atomic saved report recovery in disposable schema, fresh subprocesses',async t=>{
 const url=new URL(process.env.DATABASE_URL);
 if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('Only disposable LOCAL PostgreSQL verification is authorised');
 const admin=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:3000});
 const schema='recovery_test_'+randomUUID().replaceAll('-','');
 await admin.query(`CREATE SCHEMA ${schema}`);
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`,connectionTimeoutMillis:3000});
 t.after(async()=>{await pool.end();await admin.query(`DROP SCHEMA ${schema} CASCADE`);await admin.end();});
 await migrateDatabase(pool);
 await recoveryMatrix('postgres',{RECOVERY_SCHEMA:schema,reset:async()=>{
  await pool.query('TRUNCATE users CASCADE');
  await pool.query("INSERT INTO users(id,email) VALUES ('synthetic-owner','synthetic-owner@example.test'),('other-owner','other-owner@example.test')");
 }});
 // Independent repository/service instances share only the real database.
 const plansA=new PostgresPlanRepository(pool),plansB=new PostgresPlanRepository(pool),readyA=new PostgresReadinessRepository(pool),readyB=new PostgresReadinessRepository(pool);
 const a=new SavedReportSettlement(plansA,readyA),b=new SavedReportSettlement(plansB,readyB);
 await pool.query('TRUNCATE users CASCADE');await pool.query("INSERT INTO users(id,email) VALUES ('race','race@example.test'),('late','late@example.test')");
 await plansA.reserveTrial('race','concurrent-worker');const claim=await a.begin('race','concurrent-worker');
 const session={id:'concurrent-worker',role:'frontend-engineer',level:'senior'};
 const report={skillAssessment:Object.fromEntries(['technical','reasoning','communication'].map(k=>[k,{rating:null}])),topicCoverage:[],projectScreen:{empty:false,inputId:'u1',quote:'Synthetic answer',nextQuestion:'How would you verify the fallback?',needed:'Show test evidence.'}};
 const [one,two]=await Promise.all([a.commit('race',session,report,'synthetic',claim.reportRecovery.token),b.commit('race',session,report,'synthetic',claim.reportRecovery.token)]);
 assert.equal(one.savedReportId,two.savedReportId);assert.equal((await plansA.getState('race')).usedInterviews,1);assert.equal((await readyA.dashboard('race')).reports.length,1);assert.equal((await readyA.dashboard('race')).tasks.length,1);
 await readyA.delete('race');await assert.rejects(b.commit('race',session,report,'synthetic',claim.reportRecovery.token),{statusCode:410});assert.equal((await readyA.dashboard('race')).reports.length,0);
 await plansA.reserveTrial('late','released-worker');const old=await a.begin('late','released-worker');await plansB.abandonSavedReport('late','released-worker',old.reportRecovery.token);
 await assert.rejects(a.commit('late',{...session,id:'released-worker'},report,'synthetic',old.reportRecovery.token),{statusCode:409});assert.equal((await plansB.getState('late')).availableInterviews,1);assert.equal((await readyB.dashboard('late')).reports.length,0);

});
