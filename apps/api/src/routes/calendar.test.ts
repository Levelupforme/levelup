import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { signOAuthState, signUserToken } from '../auth/jwt.ts';
import { createApp } from '../app.ts';
import { prisma } from '../db.ts';

const GOOGLE_KEYS = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'] as const;
const configured = {
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-secret',
  GOOGLE_REDIRECT_URI: 'http://localhost:8787/v1/calendar/google/callback',
};

function useGoogleEnv(values: Partial<Record<(typeof GOOGLE_KEYS)[number], string>>) {
  const previous = new Map(GOOGLE_KEYS.map((key) => [key, process.env[key]]));
  for (const key of GOOGLE_KEYS) {
    const value = values[key];
    if (value) process.env[key] = value;
    else delete process.env[key];
  }
  return () => {
    for (const key of GOOGLE_KEYS) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

function request(path: string, init?: { method?: string; token?: string; accept?: string }) {
  const headers: Record<string, string> = {};
  if (init?.token) headers.authorization = `Bearer ${init.token}`;
  if (init?.accept) headers.accept = init.accept;
  return createApp().request(path, { method: init?.method ?? 'GET', headers });
}

function skipWithoutDb(t: { skip: (message?: string) => void }) {
  if (process.env.DATABASE_URL) return false;
  t.skip('DATABASE_URL is not set');
  return true;
}

async function withUser<T>(fn: (user: { token: string; userId: string }) => Promise<T>) {
  const deviceId = `phase4-task7-${crypto.randomUUID()}`;
  try {
    const res = await createApp().request('/v1/auth/device', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    });
    assert.equal(res.status, 200);
    const created = (await res.json()) as { token: string; userId: string };
    return await fn(created);
  } finally {
    await prisma.user.deleteMany({ where: { deviceId } });
  }
}

describe('google calendar routes', { concurrency: 1 }, () => {
  test('GET /v1/calendar/google/start requires a bearer token', async () => {
    const res = await request('/v1/calendar/google/start');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'unauthorized' });
  });

  test('GET /v1/calendar/google/start is 501 until Google env is set', async () => {
    const restore = useGoogleEnv({});
    try {
      const token = await signUserToken('user_start');
      const res = await request('/v1/calendar/google/start', { token });
      assert.equal(res.status, 501);
      assert.deepEqual(await res.json(), { error: 'google_not_configured' });
    } finally {
      restore();
    }
  });

  test('GET /v1/calendar/google/start returns an auth url with signed oauth state', async () => {
    const restore = useGoogleEnv(configured);
    try {
      const token = await signUserToken('user_start');
      const res = await request('/v1/calendar/google/start', { token });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { url: string };
      const url = new URL(body.url);
      assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
      assert.equal(url.searchParams.get('client_id'), 'test-client');
      const state = url.searchParams.get('state');
      assert.ok(state && state.split('.').length === 3);
      assert.notEqual(state, 'user_start');
      assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/calendar.readonly');
      assert.equal(body.url.includes('test-secret'), false);
    } finally {
      restore();
    }
  });

  test('GET /v1/calendar/google/callback stays public and is 501 until Google env is set', async () => {
    const restore = useGoogleEnv({});
    try {
      const res = await request('/v1/calendar/google/callback');
      assert.equal(res.status, 501);
      assert.deepEqual(await res.json(), { error: 'google_not_configured' });
    } finally {
      restore();
    }
  });

  test('GET /v1/calendar/google/callback rejects a denied grant, a missing code, and a missing state', async () => {
    const restore = useGoogleEnv(configured);
    try {
      const denied = await request('/v1/calendar/google/callback?error=access_denied');
      assert.equal(denied.status, 400);
      assert.deepEqual(await denied.json(), { error: 'oauth_denied' });

      const missingCode = await request('/v1/calendar/google/callback');
      assert.equal(missingCode.status, 400);
      assert.deepEqual(await missingCode.json(), { error: 'missing_code' });

      const missingState = await request('/v1/calendar/google/callback?code=abc');
      assert.equal(missingState.status, 400);
      assert.deepEqual(await missingState.json(), { error: 'missing_state' });
    } finally {
      restore();
    }
  });

  test('GET /v1/calendar/google/callback reports a failed token exchange', async () => {
    const restore = useGoogleEnv(configured);
    const previous = globalThis.fetch;
    globalThis.fetch = async () => new Response('no', { status: 400 });
    try {
      const state = await signOAuthState('user_missing');
      const res = await request(`/v1/calendar/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
        accept: 'application/json',
      });
      assert.equal(res.status, 502);
      assert.deepEqual(await res.json(), { error: 'token_exchange_failed' });
    } finally {
      globalThis.fetch = previous;
      restore();
    }
  });

  test('GET /v1/calendar/google/callback stores the refresh token and can redirect home', async (t) => {
    if (skipWithoutDb(t)) return;
    const restore = useGoogleEnv(configured);
    const previous = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ refresh_token: 'refresh-from-google', access_token: 'access' });
    try {
      await withUser(async ({ userId }) => {
        const state = await signOAuthState(userId);
        const json = await request(`/v1/calendar/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
          accept: 'application/json',
        });
        assert.equal(json.status, 200);
        assert.deepEqual(await json.json(), { ok: true });
        const stored = await prisma.user.findUnique({ where: { id: userId }, select: { googleRefreshToken: true } });
        assert.equal(stored?.googleRefreshToken, 'refresh-from-google');

        const redirect = await request(`/v1/calendar/google/callback?code=abc&state=${encodeURIComponent(state)}`);
        assert.equal(redirect.status, 302);
        assert.equal(redirect.headers.get('location'), 'levelup://google-calendar?linked=1');
      });
    } finally {
      globalThis.fetch = previous;
      restore();
    }
  });

  test('GET /v1/calendar/google/callback is 404 for an unknown user', async (t) => {
    if (skipWithoutDb(t)) return;
    const restore = useGoogleEnv(configured);
    const previous = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ refresh_token: 'refresh-from-google' });
    try {
      const state = await signOAuthState('missing-user');
      const res = await request(`/v1/calendar/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
        accept: 'application/json',
      });
      assert.equal(res.status, 404);
      assert.deepEqual(await res.json(), { error: 'not_found' });
    } finally {
      globalThis.fetch = previous;
      restore();
    }
  });

  test('POST /v1/calendar/google/import requires a bearer token', async () => {
    const res = await request('/v1/calendar/google/import', { method: 'POST' });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'unauthorized' });
  });

  test('POST /v1/calendar/google/import is 501 until Google env is set', async () => {
    const restore = useGoogleEnv({});
    try {
      const token = await signUserToken('user_import');
      const res = await request('/v1/calendar/google/import', { method: 'POST', token });
      assert.equal(res.status, 501);
      assert.deepEqual(await res.json(), { error: 'google_not_configured' });
    } finally {
      restore();
    }
  });

  test('POST /v1/calendar/google/import is 400 until a refresh token is stored', async (t) => {
    if (skipWithoutDb(t)) return;
    const restore = useGoogleEnv(configured);
    try {
      await withUser(async ({ token }) => {
        const res = await request('/v1/calendar/google/import', { method: 'POST', token });
        assert.equal(res.status, 400);
        assert.deepEqual(await res.json(), { error: 'google_not_linked' });
      });
    } finally {
      restore();
    }
  });

  test('POST /v1/calendar/google/import merges the next 14 days and drops older google items', async (t) => {
    if (skipWithoutDb(t)) return;
    const restore = useGoogleEnv(configured);
    const previous = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('https://oauth2.googleapis.com/token')) {
        const params = new URLSearchParams(String(init?.body ?? ''));
        assert.equal(params.get('grant_type'), 'refresh_token');
        assert.equal(params.get('refresh_token'), 'stored-refresh');
        return Response.json({ access_token: 'access-import' });
      }
      assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer access-import');
      return Response.json({
        items: [
          {
            id: 'evt1',
            summary: 'Dentist',
            start: { dateTime: '2026-12-06T10:00:00+09:00' },
            end: { dateTime: '2026-12-06T11:00:00+09:00' },
          },
        ],
      });
    };
    try {
      await withUser(async ({ token, userId }) => {
        await prisma.user.update({
          where: { id: userId },
          data: {
            googleRefreshToken: 'stored-refresh',
            googleCalendarId: 'team@group.calendar.google.com',
            schedulesJson: [
              { id: 'local', title: 'Gym', kind: 'event' },
              { id: 'google_old', title: 'Old', source: 'google' },
            ],
          },
        });

        const res = await request('/v1/calendar/google/import', { method: 'POST', token });
        assert.equal(res.status, 200);
        const body = (await res.json()) as { imported: number; updatedAt: string };
        assert.equal(body.imported, 1);
        assert.match(body.updatedAt, /^\d{4}-\d{2}-\d{2}T/);
        assert.equal(JSON.stringify(body).includes('stored-refresh'), false);
        assert.equal(JSON.stringify(body).includes('access-import'), false);

        const fetched = await request('/v1/schedules', { token });
        assert.equal(fetched.status, 200);
        const stored = (await fetched.json()) as { data: Array<{ id: string; source?: string; title: string }> };
        assert.deepEqual(
          stored.data.map((item) => item.id),
          ['local', 'google_evt1'],
        );
        assert.equal(stored.data[1]?.source, 'google');
        assert.equal(stored.data[1]?.title, 'Dentist');
        assert.equal(calls.some((url) => url.includes('/calendars/team%40group.calendar.google.com/events')), true);
        const eventUrl = new URL(calls.find((url) => url.includes('/events'))!);
        const min = Date.parse(eventUrl.searchParams.get('timeMin') ?? '');
        const max = Date.parse(eventUrl.searchParams.get('timeMax') ?? '');
        assert.equal(max - min, 14 * 24 * 60 * 60 * 1000);
      });
    } finally {
      globalThis.fetch = previous;
      restore();
    }
  });

  test('POST /v1/calendar/google/import refuses to overwrite a non-list schedule document', async (t) => {
    if (skipWithoutDb(t)) return;
    const restore = useGoogleEnv(configured);
    const previous = globalThis.fetch;
    globalThis.fetch = async (input) => {
      if (String(input).startsWith('https://oauth2.googleapis.com/token')) {
        return Response.json({ access_token: 'access-import' });
      }
      return Response.json({ items: [] });
    };
    try {
      await withUser(async ({ token, userId }) => {
        await prisma.user.update({
          where: { id: userId },
          data: { googleRefreshToken: 'stored-refresh', schedulesJson: { nope: true } },
        });
        const res = await request('/v1/calendar/google/import', { method: 'POST', token });
        assert.equal(res.status, 409);
        assert.deepEqual(await res.json(), { error: 'schedules_not_a_list' });
        const still = await prisma.user.findUnique({ where: { id: userId }, select: { schedulesJson: true } });
        assert.deepEqual(still?.schedulesJson, { nope: true });
      });
    } finally {
      globalThis.fetch = previous;
      restore();
    }
  });
});

test.after(async () => {
  await prisma.$disconnect();
});
