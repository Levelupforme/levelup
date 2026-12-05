import { Hono } from 'hono';
import { requireAuth, type AuthVars } from './middleware/auth.ts';
import { authRoutes } from './routes/auth.ts';
import { registerSyncRoutes } from './routes/sync.ts';

export function createApp() {
  const app = new Hono();
  app.get('/health', (c) => c.json({ ok: true }));
  app.route('/v1/auth', authRoutes);

  const api = new Hono<{ Variables: AuthVars }>();
  api.use('*', requireAuth);
  registerSyncRoutes(api);
  app.route('/v1', api);
  return app;
}
