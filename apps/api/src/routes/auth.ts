import { Hono } from 'hono';
import { z } from 'zod';
import { signUserToken } from '../auth/jwt.ts';
import { prisma } from '../db.ts';

const bodySchema = z.object({ deviceId: z.string().min(3).max(200) });

export const authRoutes = new Hono();

authRoutes.post('/device', async (c) => {
  const parsed = bodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
  const { deviceId } = parsed.data;
  const user = await prisma.user.upsert({
    where: { deviceId },
    create: { deviceId },
    update: {},
  });
  const token = await signUserToken(user.id);
  return c.json({ token, userId: user.id });
});
