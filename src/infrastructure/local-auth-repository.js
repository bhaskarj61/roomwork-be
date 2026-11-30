import { mkdir, readFile, rename, chmod, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

/** Local-development persistence only. Use a transactional database in production. */
export class LocalAuthRepository {
  #file;
  #writeQueue = Promise.resolve();

  constructor(file) { this.#file = resolve(file); }

  async #read() {
    try {
      const data = JSON.parse(await readFile(this.#file, 'utf8'));
      // Additive migration for stores created before Google challenges existed.
      if (!Array.isArray(data.googleChallenges)) data.googleChallenges = [];
      return data;
    }
    catch (error) { if (error.code === 'ENOENT') return { users: [], sessions: [] }; throw error; }
  }

  async #write(data) {
    await mkdir(dirname(this.#file), { recursive: true, mode: 0o700 });
    const temp = `${this.#file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(data), { mode: 0o600 });
    await chmod(temp, 0o600);
    await rename(temp, this.#file);
  }

  async #update(operation) {
    const next = this.#writeQueue.then(async () => {
      const data = await this.#read();
      const result = await operation(data);
      await this.#write(data);
      return result;
    });
    this.#writeQueue = next.catch(() => {});
    return next;
  }

  async findUserByEmail(email) { return (await this.#read()).users.find((user) => user.email === email) ?? null; }
  async findUserById(id) { return (await this.#read()).users.find((user) => user.id === id) ?? null; }
  async findUserByGoogleSub(googleSub) { return (await this.#read()).users.find((user) => user.googleSub === googleSub) ?? null; }

  async attachGoogleIdentity(email, googleSub) {
    return this.#update((data) => {
      const user = data.users.find((item) => item.email === email);
      if (!user || (user.googleSub && user.googleSub !== googleSub)) return null;
      const other = data.users.find((item) => item.googleSub === googleSub && item.id !== user.id);
      if (other) return null;
      user.googleSub = googleSub;
      return user;
    });
  }

  async createGoogleUser({ email, googleSub }) {
    return this.#update((data) => {
      if (data.users.some((user) => user.email === email || user.googleSub === googleSub)) return null;
      const user = { id: randomUUID(), email, googleSub, createdAt: new Date().toISOString() };
      data.users.push(user);
      return user;
    });
  }

  async createUser({ email, passwordHash, passwordSalt }) {
    return this.#update((data) => {
      if (data.users.some((user) => user.email === email)) return null;
      const user = { id: randomUUID(), email, passwordHash, passwordSalt, createdAt: new Date().toISOString() };
      data.users.push(user);
      return user;
    });
  }

  async createSession({ userId, tokenHash, expiresAt }) {
    return this.#update((data) => {
      data.sessions = data.sessions.filter((session) => Date.parse(session.expiresAt) > Date.now());
      data.sessions.push({ id: randomUUID(), userId, tokenHash, expiresAt, createdAt: new Date().toISOString() });
    });
  }

  async createGoogleChallenge({ nonceHash, expiresAt }) {
    return this.#update((data) => {
      const now = Date.now();
      data.googleChallenges = (data.googleChallenges ?? []).filter((challenge) => Date.parse(challenge.expiresAt) > now);
      data.googleChallenges.push({ nonceHash, expiresAt });
    });
  }

  async consumeGoogleChallenge(nonceHash) {
    return this.#update((data) => {
      const now = Date.now();
      const challenges = data.googleChallenges ?? [];
      const index = challenges.findIndex((challenge) => challenge.nonceHash === nonceHash && Date.parse(challenge.expiresAt) > now);
      data.googleChallenges = challenges.filter((challenge, itemIndex) => itemIndex !== index && Date.parse(challenge.expiresAt) > now);
      return index !== -1;
    });
  }

  async findUserBySession(tokenHash) {
    const data = await this.#read();
    const session = data.sessions.find((item) => item.tokenHash === tokenHash && Date.parse(item.expiresAt) > Date.now());
    if (!session) return null;
    const user = data.users.find((item) => item.id === session.userId);
    return user ? { id: user.id, email: user.email } : null;
  }

  async deleteSession(tokenHash) {
    return this.#update((data) => { data.sessions = data.sessions.filter((session) => session.tokenHash !== tokenHash); });
  }
}
