import {beginReportAttempt,finishReportAttempt} from '../application/report-completion.js';
import {beginSavedReport,commitSavedReport,publishSavedReport,abandonSavedReport,retrySavedReport,disputeSavedReport} from '../application/saved-report-transitions.js';
import { mkdir, readFile, rename, chmod, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { getPlan } from '../domain/plans.js';

/** Single-process local adapter. Replace with PostgreSQL transactions before production. */
export class LocalPlanRepository {
  #file;
  #queue = Promise.resolve();

  constructor(file) { this.#file = resolve(file); }

  async #read() {
    try { return JSON.parse(await readFile(this.#file, 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return { accounts: {}, reservations: [], ledger: [] }; throw error; }
  }

  async #write(data) {
    await mkdir(dirname(this.#file), { recursive: true, mode: 0o700 });
    const temp = `${this.#file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(data), { mode: 0o600 });
    await chmod(temp, 0o600);
    await rename(temp, this.#file);
  }

  #update(operation) {
    const next = this.#queue.then(async () => {
      const data = await this.#read();
      const result = await operation(data);
      await this.#write(data);
      return result;
    });
    this.#queue = next.catch(() => {});
    return next;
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
    return this.#update(data => {
      const account = data.accounts[userId] ??= { trialGranted: 1, trialConsumed: 0, createdAt: new Date().toISOString() };
      if (data.ledger.some(e => e.userId === userId && e.grantId === grantId)) return false;
      account.pack = { planId: 'prep_pack', granted: 5, consumed: 0 };
      data.ledger.push({ id: randomUUID(), userId, grantId, planId: 'prep_pack', event: 'local_complimentary_grant', createdAt: new Date().toISOString() });
      return true;
    });
  }

  async getState(userId) {
    return this.#update((data) => {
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
    return this.#update((data) => {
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
    return this.#update((data) => {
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
    return this.#update((data) => {
      this.#expireReservations(data);
      const reservation = data.reservations.find((entry) => entry.userId === userId && entry.sessionId === sessionId);
      return Boolean(reservation && getPlan(reservation.planId) && reservation.status === 'reserved');
    });
  }

  async releaseTrial(userId, sessionId) {
    return this.#update((data) => {
      const reservation = data.reservations.find((entry) => entry.userId === userId && entry.sessionId === sessionId && entry.status === 'reserved');
      if (!reservation) return false;
      reservation.status = 'released';
      reservation.releasedAt = new Date().toISOString();
      data.ledger.push({ id: randomUUID(), userId, sessionId, planId: 'free_trial', event: 'interview_released', createdAt: reservation.releasedAt });
      return true;
    });
  }
  async savedReservations(user,id){await this.#queue;const d=await this.#read();return structuredClone(d.reservations.filter(r=>r.userId===user&&(!id||r.sessionId===id)));}
  beginSavedReport(user,id,token){return this.#update(d=>beginSavedReport(d,user,id,token));}
  commitSavedReport(user,id,token){return this.#update(d=>commitSavedReport(d,user,id,token));}
  publishSavedReport(user,id,token){return this.#update(d=>publishSavedReport(d,user,id,token));}
  abandonSavedReport(user,id,token){return this.#update(d=>abandonSavedReport(d,user,id,token));}
  retrySavedReport(user,id,token){return this.#update(d=>retrySavedReport(d,user,id,token));}

  disputeSavedReport(user,id,inputId,eligible){return this.#update(d=>disputeSavedReport(d,user,id,inputId,eligible));}

  beginReportAttempt(user,id,save){return this.#update(d=>beginReportAttempt(d,user,id,save));}
  finishReportAttempt(user,id,token,outcome){return this.#update(d=>finishReportAttempt(d,user,id,token,outcome));}

}
