import { Hono } from 'hono';
import { authRoutes } from './routes/auth.ts';

export function createApp() {
  const app = new Hono();
  app.get('/health', (c) => c.json({ ok: true }));
  app.route('/v1/auth', authRoutes);
  return app;
}
