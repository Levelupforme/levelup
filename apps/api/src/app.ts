import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { requireAuth, type AuthVars } from './middleware/auth.ts';
import { registerAssistantRoutes, type AssistantRouteDeps } from './routes/assistant.ts';
import { authRoutes } from './routes/auth.ts';
import { googleCallbackRoutes, registerCalendarRoutes } from './routes/calendar.ts';
import { registerFriendRoutes, registerPublicProfileRoutes } from './routes/friends.ts';
import { registerGpsRoutes } from './routes/gps.ts';
import { registerPushRoutes } from './routes/push.ts';
import { registerSyncRoutes } from './routes/sync.ts';

export type CreateAppOptions = {
  assistantDeps?: AssistantRouteDeps;
};

export function createApp(opts?: CreateAppOptions) {
  const app = new Hono();
  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(
    '*',
    cors({ origin: process.env.NODE_ENV === 'production' ? allowedOrigins : '*' }),
  );
  app.get('/health', (c) => c.json({ ok: true }));
  app.route('/v1/auth', authRoutes);
  app.route('/v1/calendar/google', googleCallbackRoutes);
  registerPublicProfileRoutes(app);

  const api = new Hono<{ Variables: AuthVars }>();
  api.use('*', requireAuth);
  registerSyncRoutes(api);
  registerCalendarRoutes(api);
  registerGpsRoutes(api);
  registerFriendRoutes(api);
  registerPushRoutes(api);
  registerAssistantRoutes(api, opts?.assistantDeps);
  app.route('/v1', api);
  return app;
}
