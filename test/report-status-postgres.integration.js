import test from 'node:test';import assert from 'node:assert/strict';import pg from 'pg';
import {migrateDatabase} from '../src/infrastructure/database/migrate.js';import {PostgresPlanRepository} from '../src/infrastructure/postgres-plan-repository.js';import {PostgresReadinessRepository} from '../src/infrastructure/postgres-readiness-repository.js';import {ReportCompletion} from '../src/application/report-completion.js';import {SavedReportSettlement} from '../src/application/saved-report-settlement.js';
test('status waits for competing PostgreSQL owner transaction and observes commit/release coherently',async t=>{
 assert.match(process.env.ROOMWORK_DISPOSABLE_DB??'',/^roomwork_test_[a-f0-9]+$/);const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:2000,statement_timeout:3000});t.after(()=>pool.end());await migrateDatabase(pool);await pool.query('TRUNCATE users CASCADE');await pool.query("INSERT INTO users(id,email) VALUES ('status-owner','status@example.test')");
 const plans=new PostgresPlanRepository(pool),ready=new PostgresReadinessRepository(pool),completion=new ReportCompletion(plans,ready,new SavedReportSettlement(plans,ready));
 for(const outcome of ['completed','failed']){
  const id='status-'+outcome;await plans.reserveTrial('status-owner',id);const attempt=await plans.beginReportAttempt('status-owner',id,true);
  const writer=await pool.connect();await writer.query('BEGIN');await writer.query("SELECT id FROM users WHERE id='status-owner' FOR UPDATE");
  const p=new PostgresPlanRepository(pool,writer),r=new PostgresReadinessRepository(pool,writer);
  if(outcome==='completed'){
   await p.consumeTrial('status-owner',id);await r.save('status-owner',{id,role:'frontend-engineer',level:'Senior'},{qualityReportVersion:1,coverage:{eligible:0,assessed:0},answerFeedback:[],skillAssessment:{},topicCoverage:[]},'offline');
  }
  await p.finishReportAttempt('status-owner',id,attempt.token,{state:outcome,saved:outcome==='completed'});
  let done=false;const pending=completion.status('status-owner',id).then(s=>{done=true;return s;});
  // Observe PostgreSQL's actual blocked lock, rather than assume a sleep hit it.
  let blocked=false;for(let n=0;n<100;n++){const q=await pool.query("SELECT count(*)::int n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");if(q.rows[0].n){blocked=true;break;}await new Promise(resolve=>setImmediate(resolve));}
  assert.equal(blocked,true);assert.equal(done,false);await writer.query('COMMIT');writer.release();const status=await pending;
  assert.equal(status.creditState,outcome==='completed'?'consumed':'released');assert.equal(status.state,outcome==='completed'?'recovered':'failed');assert.equal(status.savedReportId,outcome==='completed'?id:null);assert.equal(status.saveProgress,true);
  assert.equal(pool.waitingCount,0);await assert.rejects(()=>completion.status('another-owner',id),{statusCode:404});
  if(outcome==='completed'){await pool.query('TRUNCATE users CASCADE');await pool.query("INSERT INTO users(id,email) VALUES ('status-owner','status@example.test')");}
 }
 assert.equal(pool.totalCount,pool.idleCount,'all clients returned to the shared pool');
});
