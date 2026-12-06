import { Prisma } from '@prisma/client';
import { Hono } from 'hono';
import {
  buildGoogleAuthUrl,
  exchangeCodeForRefreshToken,
  exportSchedulesToGoogle,
  listUpcomingGoogleEvents,
  mergeGoogleSchedules,
  readGoogleConfig,
  refreshAccessToken,
} from '../calendar/google.ts';
import { signOAuthState, verifyOAuthState } from '../auth/jwt.ts';
import { prisma } from '../db.ts';
import type { AuthVars } from '../middleware/auth.ts';

const APP_RETURN_URL = 'levelup://google-calendar?linked=1';

function isMissingUser(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

export const googleCallbackRoutes = new Hono();

googleCallbackRoutes.get('/callback', async (c) => {
  const config = readGoogleConfig();
  if (!config) return c.json({ error: 'google_not_configured' }, 501);

  if (c.req.query('error')) return c.json({ error: 'oauth_denied' }, 400);
  const code = c.req.query('code');
  if (!code) return c.json({ error: 'missing_code' }, 400);
  const state = c.req.query('state');
  if (!state) return c.json({ error: 'missing_state' }, 400);

  let userId: string;
  try {
    userId = await verifyOAuthState(state);
  } catch {
    return c.json({ error: 'invalid_state' }, 400);
  }

  const exchanged = await exchangeCodeForRefreshToken(config, code);
  if (!exchanged.ok) {
    const status = exchanged.error === 'missing_refresh_token' ? 400 : 502;
    return c.json({ error: exchanged.error }, status);
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { googleRefreshToken: exchanged.refreshToken },
    });
  } catch (err) {
    if (isMissingUser(err)) return c.json({ error: 'not_found' }, 404);
    throw err;
  }

  if ((c.req.header('accept') ?? '').includes('application/json')) return c.json({ ok: true });
  return c.redirect(APP_RETURN_URL);
});

export function registerCalendarRoutes(api: Hono<{ Variables: AuthVars }>) {
  api.get('/calendar/google/start', async (c) => {
    const config = readGoogleConfig();
    if (!config) return c.json({ error: 'google_not_configured' }, 501);
    const state = await signOAuthState(c.get('userId'));
    return c.json({
      url: buildGoogleAuthUrl({
        clientId: config.clientId,
        redirectUri: config.redirectUri,
        state,
      }),
    });
  });

  api.post('/calendar/google/import', async (c) => {
    const config = readGoogleConfig();
    if (!config) return c.json({ error: 'google_not_configured' }, 501);

    const userId = c.get('userId');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { googleRefreshToken: true, googleCalendarId: true, schedulesJson: true },
    });
    if (!user) return c.json({ error: 'not_found' }, 404);
    if (!user.googleRefreshToken) return c.json({ error: 'google_not_linked' }, 400);

    const refreshed = await refreshAccessToken(config, user.googleRefreshToken);
    if (!refreshed.ok) return c.json({ error: refreshed.error }, 502);

    const listed = await listUpcomingGoogleEvents({
      accessToken: refreshed.accessToken,
      calendarId: user.googleCalendarId || 'primary',
      now: new Date(),
    });
    if (!listed.ok) return c.json({ error: listed.error }, 502);

    const merged = mergeGoogleSchedules(user.schedulesJson, listed.events);
    if (!merged.ok) return c.json({ error: 'schedules_not_a_list' }, 409);

    const updatedAt = new Date();
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          schedulesJson: merged.schedules as Prisma.InputJsonValue,
          schedulesUpdatedAt: updatedAt,
        },
      });
    } catch (err) {
      if (isMissingUser(err)) return c.json({ error: 'not_found' }, 404);
      throw err;
    }

    return c.json({ imported: listed.events.length, updatedAt: updatedAt.toISOString() });
  });

  api.post('/calendar/google/export', async (c) => {
    const config = readGoogleConfig();
    if (!config) return c.json({ error: 'google_not_configured' }, 501);

    const userId = c.get('userId');
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { googleRefreshToken: true, googleCalendarId: true, schedulesJson: true },
    });
    if (!user) return c.json({ error: 'not_found' }, 404);
    if (!user.googleRefreshToken) return c.json({ error: 'google_not_linked' }, 400);

    const refreshed = await refreshAccessToken(config, user.googleRefreshToken);
    if (!refreshed.ok) return c.json({ error: refreshed.error }, 502);

    const exported = await exportSchedulesToGoogle({
      accessToken: refreshed.accessToken,
      calendarId: user.googleCalendarId || 'primary',
      schedules: user.schedulesJson,
      nowISO: new Date().toISOString(),
    });
    if (!exported.ok) {
      const status = exported.error === 'schedules_not_a_list' ? 409 : 502;
      return c.json({ error: exported.error }, status);
    }

    if (exported.stamps.length > 0) {
      const updatedAt = new Date();
      try {
        await prisma.user.update({
          where: { id: userId },
          data: {
            schedulesJson: exported.schedules as Prisma.InputJsonValue,
            schedulesUpdatedAt: updatedAt,
          },
        });
      } catch (err) {
        if (isMissingUser(err)) return c.json({ error: 'not_found' }, 404);
        throw err;
      }
    }

    return c.json({ exported: exported.exported });
  });
}
