import { createPublicKey, verify as verifySignature } from 'node:crypto';

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const decodeJson = (value) => JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));

/** Verifies Google Identity Services ID tokens using Google's rotating public keys. */
export class GoogleIdTokenVerifier {
  #clientId;
  #keys = new Map();
  #keysExpireAt = 0;

  constructor(clientId) { this.#clientId = clientId; }

  async #getKey(kid) {
    if (Date.now() >= this.#keysExpireAt || !this.#keys.has(kid)) {
      const response = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw Object.assign(new Error('Google sign-in is temporarily unavailable. Try again.'), { statusCode: 503 });
      const body = await response.json();
      const keys = new Map((body.keys ?? []).map((key) => [key.kid, key]));
      if (!keys.size) throw Object.assign(new Error('Google sign-in is temporarily unavailable. Try again.'), { statusCode: 503 });
      this.#keys = keys;
      const maxAge = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 300);
      this.#keysExpireAt = Date.now() + Math.min(maxAge, 3600) * 1000;
    }
    const jwk = this.#keys.get(kid);
    if (!jwk) throw Object.assign(new Error('Google sign-in could not verify this account. Please try again.'), { statusCode: 401 });
    return createPublicKey({ key: jwk, format: 'jwk' });
  }

  async verify(token, expectedNonce) {
    if (!this.#clientId) throw Object.assign(new Error('Google sign-in is not configured on this local API.'), { statusCode: 503 });
    if (typeof token !== 'string' || token.length > 12000) throw Object.assign(new Error('Google sign-in could not verify this account. Please try again.'), { statusCode: 401 });
    try {
      const parts = token.split('.');
      if (parts.length !== 3) throw new Error('Malformed token');
      const [encodedHeader, encodedClaims, encodedSignature] = parts;
      const header = decodeJson(encodedHeader);
      const claims = decodeJson(encodedClaims);
      if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Unsupported token');
      const publicKey = await this.#getKey(header.kid);
      const validSignature = verifySignature('RSA-SHA256', Buffer.from(`${encodedHeader}.${encodedClaims}`), publicKey, Buffer.from(encodedSignature, 'base64url'));
      const audienceMatches = claims.aud === this.#clientId || (
        Array.isArray(claims.aud)
        && claims.aud.includes(this.#clientId)
        && claims.azp === this.#clientId
      );
      const issuerMatches = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
      const now = Math.floor(Date.now() / 1000);
      const issuedAtIsValid = Number.isFinite(claims.iat) && claims.iat <= now + 60;
      if (!validSignature || !audienceMatches || !issuerMatches || typeof claims.sub !== 'string' || !claims.sub || typeof claims.email !== 'string' || claims.email_verified !== true || typeof expectedNonce !== 'string' || !expectedNonce || claims.nonce !== expectedNonce || !Number.isFinite(claims.exp) || claims.exp <= now || !issuedAtIsValid) throw new Error('Invalid identity claims');
      return { googleSub: claims.sub, email: claims.email.trim().toLowerCase() };
    } catch (error) {
      if (error.statusCode) throw error;
      if (error.name === 'TimeoutError' || error.name === 'TypeError') throw Object.assign(new Error('Google sign-in could not reach Google. Check your connection and try again.'), { statusCode: 503 });
      throw Object.assign(new Error('Google sign-in could not verify this account. Please try again.'), { statusCode: 401 });
    }
  }
}
