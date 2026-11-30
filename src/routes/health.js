export async function healthRoutes(app) {
  app.get('/health', async () => ({ status: 'ok', mode: 'local', aiConfigured: Boolean(process.env.OPENAI_API_KEY) }));
}
