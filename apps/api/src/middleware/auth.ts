import { createMiddleware } from 'hono/factory';
import { verifyUserToken } from '../auth/jwt.ts';

export type AuthVars = { userId: string };

export const requireAuth = createMiddleware<{ Variables: AuthVars }>(async (c, next) => {
  const header = c.req.header('authorization') ?? '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return c.json({ error: 'unauthorized' }, 401);
  try {
    const userId = await verifyUserToken(m[1]!);
    c.set('userId', userId);
    await next();
  } catch {
    return c.json({ error: 'unauthorized' }, 401);
  }
});
