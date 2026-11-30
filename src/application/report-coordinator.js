/** Local, single-process request deduplication. Never stores the raw transcript. */
export class ReportCoordinator {
  #entries = new Map();
  constructor({ ttlMs = 30 * 60 * 1000, maxEntries = 200, now = Date.now } = {}) {
    this.ttlMs = ttlMs; this.maxEntries = maxEntries; this.now = now;
  }
  async run(userId, sessionId, { authorize, generate, commit }) {
    const key = JSON.stringify([userId, sessionId]);
    for (const [id, entry] of this.#entries) {
      if (!entry.pending && entry.expiresAt <= this.now()) this.#entries.delete(id);
    }
    let entry = this.#entries.get(key);
    if (entry?.pending) return entry.pending;
    if (entry?.result) return structuredClone(entry.result);
    if (!entry) {
      if (this.#entries.size >= this.maxEntries) throw Object.assign(new Error('Report service is busy. Please retry shortly.'), { statusCode: 503 });
      entry = { expiresAt: this.now() + this.ttlMs };
      this.#entries.set(key, entry);
    }
    entry.pending = (async () => {
      if (!entry.report) await authorize();
      // Retain a successful evaluation if allowance reconciliation fails so retry
      // does not buy another model response. No transcript is retained here.
      entry.report ??= await generate();
      const result = await commit(structuredClone(entry.report));
      entry.result = structuredClone(result);
      return result;
    })();
    try { return structuredClone(await entry.pending); }
    finally {
      entry.pending = null;
      if (!entry.report) this.#entries.delete(key);
    }
  }
  forget(userId, sessionId) { this.#entries.delete(JSON.stringify([userId, sessionId])); }
}
