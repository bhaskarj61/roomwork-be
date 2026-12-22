import {launchPlans} from '../payments/catalog.js';
export async function planRoutes(app, { service, requireAuth }) {
  app.get('/plans', async () => ({...service.catalog(),plans:launchPlans()}));
  app.get('/plans/me', { preHandler: requireAuth }, async (request) => service.state(request.user.id));
}
