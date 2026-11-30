export async function planRoutes(app, { service, requireAuth }) {
  app.get('/plans', async () => service.catalog());
  app.get('/plans/me', { preHandler: requireAuth }, async (request) => service.state(request.user.id));
}
