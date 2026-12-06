import { Prisma } from '@prisma/client';
import { Hono } from 'hono';

import {
  buildExpoPushMessages,
  normalizePushTokens,
  sendExpoPushMessages,
  upsertPushToken,
  type PushTokenRecord,
} from '../domain/pushTokens.ts';
import { prisma } from '../db.ts';
import type { AuthVars } from '../middleware/auth.ts';

function platformOf(value: unknown): PushTokenRecord['platform'] {
  if (value === 'ios' || value === 'android' || value === 'web' || value === 'unknown') return value;
  return 'unknown';
}

export function registerPushRoutes(api: Hono<{ Variables: AuthVars }>) {
  api.post('/push/register', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'invalid_body' }, 400);
    const token = (body as { token?: unknown }).token;
    if (typeof token !== 'string' || token.trim().length < 8) return c.json({ error: 'invalid_token' }, 400);
    const platform = platformOf((body as { platform?: unknown }).platform);

    const userId = c.get('userId');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pushTokensJson: true },
    });
    if (!user) return c.json({ error: 'not_found' }, 404);

    const next = upsertPushToken(user.pushTokensJson, {
      token,
      platform,
      nowISO: new Date().toISOString(),
    });

    try {
      await prisma.user.update({
        where: { id: userId },
        data: { pushTokensJson: next as Prisma.InputJsonValue },
      });
    } catch {
      return c.json({ error: 'not_found' }, 404);
    }

    return c.json({ ok: true, count: next.length });
  });

  api.post('/push/notify', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') return c.json({ error: 'invalid_body' }, 400);
    const title = (body as { title?: unknown }).title;
    const message = (body as { body?: unknown }).body;
    if (typeof title !== 'string' || title.trim().length === 0) return c.json({ error: 'invalid_title' }, 400);
    if (typeof message !== 'string' || message.trim().length === 0) return c.json({ error: 'invalid_body' }, 400);

    const userId = c.get('userId');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pushTokensJson: true },
    });
    if (!user) return c.json({ error: 'not_found' }, 404);

    const tokens = normalizePushTokens(user.pushTokensJson);
    const messages = buildExpoPushMessages(tokens, { title: title.trim(), body: message.trim() });
    const sent = await sendExpoPushMessages(messages);
    if (!sent.ok) {
      const status = sent.error === 'empty' ? 400 : 502;
      return c.json({ error: sent.error }, status);
    }
    return c.json({ ok: true, sent: sent.sent });
  });
}
