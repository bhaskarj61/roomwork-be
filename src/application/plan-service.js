import { PLAN_CATALOG, getPlan } from '../domain/plans.js';

export class PlanService {
  constructor(repository) { this.repository = repository; }

  catalog() {
    return { currency: 'INR', checkoutEnabled: false, plans: PLAN_CATALOG };
  }

  async state(userId) { await this.reconcileSavedReports?.(userId);return this.repository.getState(userId); }

  async reserveTrial(userId, sessionId) {
    return this.repository.reserveTrial(userId, sessionId);
  }

  async consumeTrial(userId, sessionId) {
    const state = await this.repository.getState(userId);
    const reservation = await this.repository.consumeTrial(userId, sessionId);
    return Boolean(reservation && getPlan(state.planId));
  }

  hasActiveTrialReservation(userId, sessionId) {
    return this.repository.hasActiveTrialReservation(userId, sessionId);
  }

  releaseTrial(userId, sessionId) { return this.repository.releaseTrial(userId, sessionId); }
}
