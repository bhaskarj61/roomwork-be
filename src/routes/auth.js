import { expiredSessionCookie, readSessionCookie, sessionCookie } from '../application/auth-service.js';

export async function authRoutes(app, { service, secureCookies, googleClientId }) {
  app.get('/auth/google/config', async () => ({ enabled: Boolean(googleClientId), clientId: googleClientId ?? '' }));

  app.post('/auth/google/nonce', async (_request, reply) => {
    if (!googleClientId) return reply.code(503).send({ error: 'Google sign-in is not configured on this local API.' });
    const nonce = await service.createGoogleChallenge();
    return { nonce };
  });

  app.post('/auth/google', async (request, reply) => {
    const nonce = request.body?.nonce;
    const result = await service.loginWithGoogle(request.body ?? {}, nonce, request.ip);
    reply.header('Set-Cookie', sessionCookie(result.token, secureCookies));
    return { user: result.user };
  });

  app.post('/auth/register', async (_request, reply) => reply.code(410).send({ error: 'Email and password accounts are not available yet. Continue with Google.' }));
  app.post('/auth/login', async (_request, reply) => reply.code(410).send({ error: 'Email and password sign-in is not available yet. Continue with Google.' }));

  app.get('/auth/me', async (request) => ({ user: request.user ?? null }));

  app.post('/auth/logout', async (request, reply) => {
    await service.logout(readSessionCookie(request));
    reply.header('Set-Cookie', expiredSessionCookie(secureCookies));
    return { loggedOut: true };
  });
}
