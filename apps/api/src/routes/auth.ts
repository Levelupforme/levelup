import { createHash } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { signUserToken } from '../auth/jwt.ts';
import { prisma } from '../db.ts';

const bodySchema = z.object({ deviceId: z.string().min(3).max(200) });

export const authRoutes = new Hono();

function localFallbackUserId(deviceId: string): string {
  return `local_${createHash('sha256').update(deviceId).digest('hex').slice(0, 16)}`;
}

authRoutes.post('/device', async (c) => {
  const parsed = bodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
  const { deviceId } = parsed.data;

  const allowFallback =
    process.env.NODE_ENV !== 'production' && process.env.AUTH_DISABLE_LOCAL_FALLBACK !== '1';
  let userId: string | null = null;

  if (process.env.DATABASE_URL) {
    try {
      const user = await prisma.user.upsert({
        where: { deviceId },
        create: { deviceId },
        update: {},
      });
      userId = user.id;
    } catch {
      if (!allowFallback) return c.json({ error: 'database_unavailable' }, 503);
    }
  }

  if (!userId) {
    if (!allowFallback) {
      return c.json({ error: 'database_unavailable' }, 503);
    }
    userId = localFallbackUserId(deviceId);
  }

  const token = await signUserToken(userId);
  return c.json({ token, userId });
});
