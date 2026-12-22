import {beginReportAttempt,finishReportAttempt} from '../application/report-completion.js';
import {PostgresReadinessRepository} from './postgres-readiness-repository.js';
import {beginSavedReport,commitSavedReport,publishSavedReport,abandonSavedReport,retrySavedReport,disputeSavedReport} from '../application/saved-report-transitions.js';
import { randomUUID } from 'node:crypto';
import { getPlan } from '../domain/plans.js';

/** Row locks serialize credit transitions for one account across API processes. */
export class PostgresPlanRepository {
  constructor(pool, client = null) { this.pool = pool; this.client = client; }

  async #update(userId, operation) {
    const client = this.client ?? await this.pool.connect();
    try {
      if (!this.client) await client.query('BEGIN');
      await client.query(`INSERT INTO credit_accounts(user_id, account) VALUES ($1,$2)
        ON CONFLICT (user_id) DO NOTHING`, [userId, JSON.stringify({ trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() })]);
      const account = await client.query('SELECT account FROM credit_accounts WHERE user_id=$1 FOR UPDATE', [userId]);
      const reservations = await client.query('SELECT data FROM credit_reservations WHERE user_id=$1', [userId]);
      const ledger = await client.query('SELECT data FROM credit_ledger WHERE user_id=$1', [userId]);
      const data = { accounts: { [userId]: account.rows[0].account }, reservations: reservations.rows.map(r => r.data), ledger: ledger.rows.map(r => r.data) };
      const previousLedger = new Set(data.ledger.map(e => e.id));
      const result = await operation(data);
      await client.query('UPDATE credit_accounts SET account=$2 WHERE user_id=$1', [userId, JSON.stringify(data.accounts[userId])]);
      for (const entry of data.reservations) {
        const saved = await client.query(`INSERT INTO credit_reservations(session_id,user_id,data) VALUES ($1,$2,$3)
          ON CONFLICT(session_id) DO UPDATE SET data=EXCLUDED.data WHERE credit_reservations.user_id=EXCLUDED.user_id RETURNING session_id`, [entry.sessionId,userId,JSON.stringify(entry)]);
        if (!saved.rowCount) throw new Error('Interview reservation belongs to another account.');
      }
      for (const entry of data.ledger) {
        if (!previousLedger.has(entry.id)) await client.query('INSERT INTO credit_ledger(id,user_id,data) VALUES ($1,$2,$3)', [entry.id,userId,JSON.stringify(entry)]);
      }
      if (!this.client) await client.query('COMMIT');
      return result;
    } catch (error) { if (!this.client) await client.query('ROLLBACK'); throw error; }
    finally { if (!this.client) client.release(); }
  }

  #expireReservations(data) {
    const now = Date.now();
    for (const entry of data.reservations) {
      if (entry.status !== 'reserved' || !entry.expiresAt || Date.parse(entry.expiresAt) > now) continue;
      entry.status = 'released';
      entry.releasedAt = new Date(now).toISOString();
      data.ledger.push({ id: randomUUID(), userId: entry.userId, sessionId: entry.sessionId, planId: entry.planId, event: 'reservation_expired', createdAt: entry.releasedAt });
    }
  }

  async grantLocalPack(userId, grantId) {
    return this.#update(userId, data => {
      const account = data.accounts[userId] ??= { trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() };
      if (data.ledger.some(e => e.userId === userId && e.grantId === grantId)) return false;
      account.pack = { planId: 'prep_pack', granted: (account.pack?.granted ?? 0) + 5, consumed: account.pack?.consumed ?? 0 };
      data.ledger.push({ id: randomUUID(), userId, grantId, planId: 'prep_pack', event: 'local_complimentary_grant', createdAt: new Date().toISOString() });
      return true;
    });
  }

  async getState(userId) {
    return this.#update(userId, (data) => {
      this.#expireReservations(data);
      data.accounts[userId] ??= { trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() };
      const account = data.accounts[userId];
      const planId = account.pack?.planId ?? 'free_trial';
      const granted = account.pack?.granted ?? account.trialGranted;
      const consumed = account.pack?.consumed ?? account.trialConsumed;
      const activeReservations = data.reservations.filter((entry) => entry.userId === userId && entry.planId === planId && entry.status === 'reserved').length;
      return {
        planId, maxDurationSeconds: getPlan(planId).maxDurationSeconds,
        availableInterviews: Math.max(0, granted - consumed - activeReservations),
        usedInterviews: consumed,
        reservedInterviews: activeReservations,
      };
    });
  }

  async reserveTrial(userId, sessionId) {
    return this.#update(userId, (data) => {
      this.#expireReservations(data);
      data.accounts[userId] ??= { trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() };
      const existing = data.reservations.find((entry) => entry.sessionId === sessionId);
      if (existing) return existing.userId === userId && existing.status === 'reserved' ? existing : null;
      const account = data.accounts[userId];
      const planId = account.pack?.planId ?? 'free_trial';
      const inUse = data.reservations.filter((entry) => entry.userId === userId && entry.planId === planId && entry.status === 'reserved').length;
      if ((account.pack?.consumed ?? account.trialConsumed) + inUse >= (account.pack?.granted ?? account.trialGranted)) return null;
      const createdAt = new Date().toISOString();
      const reservation = { id: randomUUID(), userId, sessionId, planId, status: 'reserved', createdAt, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() };
      data.reservations.push(reservation);
      data.ledger.push({ id: randomUUID(), userId, sessionId, planId, event: 'interview_reserved', createdAt: reservation.createdAt });
      return reservation;
    });
  }

  async consumeTrial(userId, sessionId) {
    return this.#update(userId, (data) => {
      this.#expireReservations(data);
      const reservation = data.reservations.find((entry) => entry.userId === userId && entry.sessionId === sessionId);
      if (!reservation) return false;
      if (reservation.status === 'consumed') return true;
      if (reservation.status !== 'reserved') return false;
      reservation.status = 'consumed';
      reservation.consumedAt = new Date().toISOString();
      data.accounts[userId] ??= { trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() };
      if (reservation.planId === 'prep_pack') data.accounts[userId].pack.consumed += 1;
      else data.accounts[userId].trialConsumed += 1;
      data.ledger.push({ id: randomUUID(), userId, sessionId, planId: reservation.planId, event: 'interview_consumed', createdAt: reservation.consumedAt });
      return true;
    });
  }

  async hasActiveTrialReservation(userId, sessionId) {
    return this.#update(userId, (data) => {
      this.#expireReservations(data);
      const reservation = data.reservations.find((entry) => entry.userId === userId && entry.sessionId === sessionId);
      return Boolean(reservation && getPlan(reservation.planId) && reservation.status === 'reserved');
    });
  }

  async releaseTrial(userId, sessionId) {
    return this.#update(userId, (data) => {
      const reservation = data.reservations.find((entry) => entry.userId === userId && entry.sessionId === sessionId && entry.status === 'reserved');
      if (!reservation) return false;
      reservation.status = 'released';
      reservation.releasedAt = new Date().toISOString();
      data.ledger.push({ id: randomUUID(), userId, sessionId, planId: 'free_trial', event: 'interview_released', createdAt: reservation.releasedAt });
      return true;
    });
  }
  async savedReservations(user,id){const r=await (this.client??this.pool).query('SELECT data FROM credit_reservations WHERE user_id=$1 AND ($2::text IS NULL OR session_id=$2)',[user,id??null]);return r.rows.map(r=>r.data);}
  beginSavedReport(user,id,token){return this.#update(user,d=>beginSavedReport(d,user,id,token));}
  commitSavedReport(user,id,token){return this.#update(user,d=>commitSavedReport(d,user,id,token));}
  publishSavedReport(user,id,token){return this.#update(user,d=>publishSavedReport(d,user,id,token));}
  abandonSavedReport(user,id,token){return this.#update(user,d=>abandonSavedReport(d,user,id,token));}
  async atomicSavedReport(readiness,user,operation){
    if(readiness.pool!==this.pool)throw Object.assign(new Error('Saved report stores must share a database transaction.'),{statusCode:503});
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      const owner=await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
      if(!owner.rowCount)throw Object.assign(new Error('Interview not found.'),{statusCode:404});
      const result=await operation(new PostgresPlanRepository(this.pool,client),new PostgresReadinessRepository(this.pool,client));
      await client.query('COMMIT');return result;
    }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  }

  retrySavedReport(user,id,token){return this.#update(user,d=>retrySavedReport(d,user,id,token));}

  disputeSavedReport(user,id,inputId,eligible){return this.#update(user,d=>disputeSavedReport(d,user,id,inputId,eligible));}

  beginReportAttempt(user,id,save){return this.#update(user,d=>beginReportAttempt(d,user,id,save));}
  finishReportAttempt(user,id,token,outcome){return this.#update(user,d=>finishReportAttempt(d,user,id,token,outcome));}

}
