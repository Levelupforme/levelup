import { Prisma } from '@prisma/client';
import type { Hono } from 'hono';
import { z } from 'zod';

import { prisma } from '../db.ts';
import type { AuthVars } from '../middleware/auth.ts';

const profileSchema = z.object({
  code: z.string().min(4).max(16),
  displayName: z.string().min(1).max(40),
  level: z.number().int().nonnegative(),
  stickers: z.array(z.string()).max(24),
  skinId: z.string().min(1).max(40),
});

const friendsDocSchema = z.object({
  data: z.json(),
  clientUpdatedAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)))
    .optional(),
});

function isMissingUser(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

/** Authenticated friend list + publish my public profile. */
export function registerFriendRoutes(api: Hono<{ Variables: AuthVars }>) {
  api.get('/friends', async (c) => {
    const user = await prisma.user.findUnique({
      where: { id: c.get('userId') },
      select: { friendsJson: true, friendsUpdatedAt: true },
    });
    if (!user) return c.json({ data: null, updatedAt: null }, 404);
    if (user.friendsJson == null && user.friendsUpdatedAt == null) {
      return c.json({ data: null, updatedAt: null }, 404);
    }
    return c.json({
      data: user.friendsJson ?? null,
      updatedAt: user.friendsUpdatedAt?.toISOString() ?? null,
    });
  });

  api.put('/friends', async (c) => {
    const parsed = friendsDocSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
    const updatedAt = new Date();
    const json =
      parsed.data.data === null ? Prisma.DbNull : (parsed.data.data as Prisma.InputJsonValue);
    try {
      const user = await prisma.user.update({
        where: { id: c.get('userId') },
        data: { friendsJson: json, friendsUpdatedAt: updatedAt },
        select: { friendsJson: true, friendsUpdatedAt: true },
      });
      return c.json({
        data: user.friendsJson ?? null,
        updatedAt: user.friendsUpdatedAt?.toISOString() ?? null,
      });
    } catch (err) {
      if (isMissingUser(err)) return c.json({ error: 'not_found' }, 404);
      throw err;
    }
  });

  api.put('/public/me', async (c) => {
    const parsed = profileSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
    try {
      await prisma.user.update({
        where: { id: c.get('userId') },
        data: {
          friendCode: parsed.data.code,
          publicProfileJson: parsed.data as Prisma.InputJsonValue,
        },
      });
      return c.json({ ok: true, profile: parsed.data });
    } catch (err) {
      if (isMissingUser(err)) return c.json({ error: 'not_found' }, 404);
      throw err;
    }
  });
}

/** Public lookup — mount outside requireAuth. */
export function registerPublicProfileRoutes(app: Hono) {
  app.get('/v1/public/:code', async (c) => {
    const code = c.req.param('code').trim().toUpperCase();
    try {
      const user = await prisma.user.findFirst({
        where: { friendCode: code },
        select: { publicProfileJson: true },
      });
      if (!user?.publicProfileJson) return c.json({ error: 'not_found' }, 404);
      return c.json(user.publicProfileJson);
    } catch {
      return c.json({ error: 'not_found' }, 404);
    }
  });
}
