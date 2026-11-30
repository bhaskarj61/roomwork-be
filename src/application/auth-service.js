import { createHash, randomBytes } from 'node:crypto';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const GOOGLE_NONCE_TTL_MS = 5 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const safeUser = ({ id, email }) => ({ id, email });

export class AuthService {
  #repository;
  #googleVerifier;
  #attempts = new Map();

  constructor(repository, googleVerifier) { this.#repository = repository; this.#googleVerifier = googleVerifier; }

  #checkRateLimit(ip) {
    const now = Date.now();
    const entry = this.#attempts.get(ip);
    if (entry && now < entry.blockedUntil) throw Object.assign(new Error('Too many attempts. Wait 15 minutes and try again.'), { statusCode: 429 });
    if (!entry || now - entry.startedAt > 15 * 60 * 1000) this.#attempts.set(ip, { startedAt: now, count: 1, blockedUntil: 0 });
    else if (++entry.count > 8) { entry.blockedUntil = now + 15 * 60 * 1000; throw Object.assign(new Error('Too many attempts. Wait 15 minutes and try again.'), { statusCode: 429 }); }
  }

  async createGoogleChallenge() {
    if (!this.#googleVerifier) throw Object.assign(new Error('Google sign-in is not configured on this local API.'), { statusCode: 503 });
    const nonce = randomBytes(32).toString('base64url');
    await this.#repository.createGoogleChallenge({
      nonceHash: hashToken(nonce),
      expiresAt: new Date(Date.now() + GOOGLE_NONCE_TTL_MS).toISOString(),
    });
    return nonce;
  }

  async loginWithGoogle({ credential }, nonce, ip) {
    this.#checkRateLimit(ip);
    if (!this.#googleVerifier) throw Object.assign(new Error('Google sign-in is not configured on this local API.'), { statusCode: 503 });
    if (typeof nonce !== 'string' || !nonce || !await this.#repository.consumeGoogleChallenge(hashToken(nonce))) {
      throw Object.assign(new Error('Google sign-in expired. Please start again.'), { statusCode: 401 });
    }
    const identity = await this.#googleVerifier.verify(credential, nonce);
    let user = await this.#repository.findUserByGoogleSub(identity.googleSub);
    if (!user) {
      const existingEmailUser = await this.#repository.findUserByEmail(identity.email);
      user = existingEmailUser
        ? await this.#repository.attachGoogleIdentity(identity.email, identity.googleSub)
        : await this.#repository.createGoogleUser(identity);
    }
    if (!user) throw Object.assign(new Error('This Google account could not be linked. Sign in with your existing account or contact support.'), { statusCode: 409 });
    return { user: safeUser(user), token: await this.#newSession(user.id) };
  }

  async #newSession(userId) {
    const token = randomBytes(32).toString('base64url');
    await this.#repository.createSession({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString() });
    return token;
  }

  async authenticate(token) { return token ? this.#repository.findUserBySession(hashToken(token)) : null; }
  async logout(token) { if (token) await this.#repository.deleteSession(hashToken(token)); }
}

export const sessionCookie = (token, secure) => `roomwork_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? '; Secure' : ''}`;
export const expiredSessionCookie = (secure) => `roomwork_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
export function readSessionCookie(request) {
  const pair = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('roomwork_session='));
  return pair?.slice('roomwork_session='.length) || '';
}
