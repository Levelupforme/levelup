import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleAuthUrl,
  exchangeCodeForRefreshToken,
  googleImportWindow,
  listUpcomingGoogleEvents,
  mapGoogleEvents,
  mergeGoogleSchedules,
  readGoogleConfig,
  refreshAccessToken,
  markSchedulesExported,
  selectSchedulesForExport,
} from './google.ts';

const config = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  redirectUri: 'http://localhost:8787/v1/calendar/google/callback',
};

test('readGoogleConfig requires a client id, secret, and redirect uri', () => {
  assert.equal(readGoogleConfig({}), null);
  assert.equal(
    readGoogleConfig({
      GOOGLE_CLIENT_ID: 'id',
      GOOGLE_CLIENT_SECRET: 'secret',
    }),
    null,
  );
  assert.equal(
    readGoogleConfig({
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: 'secret',
      GOOGLE_REDIRECT_URI: 'http://localhost/cb',
    }),
    null,
  );
  assert.deepEqual(
    readGoogleConfig({
      GOOGLE_CLIENT_ID: 'id',
      GOOGLE_CLIENT_SECRET: 'secret',
      GOOGLE_REDIRECT_URI: 'http://localhost/cb',
    }),
    { clientId: 'id', clientSecret: 'secret', redirectUri: 'http://localhost/cb' },
  );
});

test('buildGoogleAuthUrl asks for offline calendar events scope and puts the user id in state', () => {
  const url = new URL(
    buildGoogleAuthUrl({
      clientId: 'client-id',
      redirectUri: config.redirectUri,
      state: 'user_123',
    }),
  );
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(url.searchParams.get('client_id'), 'client-id');
  assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/calendar.events');
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.equal(url.searchParams.get('prompt'), 'consent');
  assert.equal(url.searchParams.get('state'), 'user_123');
  assert.equal(url.searchParams.has('client_secret'), false);
});

test('googleImportWindow covers the next 14 days', () => {
  assert.deepEqual(googleImportWindow(new Date('2026-12-06T00:00:00.000Z')), {
    timeMin: '2026-12-06T00:00:00.000Z',
    timeMax: '2026-12-20T00:00:00.000Z',
  });
});

test('mapGoogleEvents maps timed and all-day events and skips cancelled or incomplete ones', () => {
  const items = mapGoogleEvents([
    {
      id: 'evt1',
      summary: '  Dentist  ',
      status: 'confirmed',
      start: { dateTime: '2026-12-06T10:00:00+09:00' },
      end: { dateTime: '2026-12-06T11:00:00+09:00' },
    },
    {
      id: 'allday',
      summary: 'Holiday',
      start: { date: '2026-12-07' },
      end: { date: '2026-12-08' },
    },
    {
      id: 'gone',
      status: 'cancelled',
      summary: 'Nope',
      start: { dateTime: '2026-12-06T01:00:00.000Z' },
      end: { dateTime: '2026-12-06T02:00:00.000Z' },
    },
    { summary: 'no id', start: { dateTime: '2026-12-06T01:00:00.000Z' } },
    { id: 'nostart', summary: 'No start' },
    { id: 'blank', summary: '   ', start: { date: '2026-12-08' } },
  ]);

  assert.deepEqual(items, [
    {
      id: 'google_evt1',
      title: 'Dentist',
      kind: 'event',
      category: 'personal',
      startsAt: '2026-12-06T01:00:00.000Z',
      endsAt: '2026-12-06T02:00:00.000Z',
      status: 'pending',
      completedAt: null,
      source: 'google',
    },
    {
      id: 'google_allday',
      title: 'Holiday',
      kind: 'event',
      category: 'personal',
      startsAt: '2026-12-07T00:00:00.000Z',
      endsAt: '2026-12-08T00:00:00.000Z',
      status: 'pending',
      completedAt: null,
      source: 'google',
    },
    {
      id: 'google_blank',
      title: '제목 없음',
      kind: 'event',
      category: 'personal',
      startsAt: '2026-12-08T00:00:00.000Z',
      endsAt: '2026-12-08T00:00:00.000Z',
      status: 'pending',
      completedAt: null,
      source: 'google',
    },
  ]);
});

test('mergeGoogleSchedules replaces earlier google items and keeps everything else', () => {
  const imported = [
    {
      id: 'google_new',
      title: 'New',
      kind: 'event' as const,
      category: 'personal' as const,
      startsAt: '2026-12-06T01:00:00.000Z',
      endsAt: '2026-12-06T02:00:00.000Z',
      status: 'pending' as const,
      completedAt: null,
      source: 'google' as const,
    },
  ];
  assert.deepEqual(
    mergeGoogleSchedules(
      [
        { id: 'local', title: 'Gym' },
        { id: 'google_old', title: 'Old', source: 'google' },
      ],
      imported,
    ),
    {
      ok: true,
      schedules: [{ id: 'local', title: 'Gym' }, ...imported],
    },
  );
  assert.deepEqual(mergeGoogleSchedules(null, imported), { ok: true, schedules: imported });
  assert.deepEqual(mergeGoogleSchedules({ not: 'a list' }, imported), { ok: false });
});

test('exchangeCodeForRefreshToken posts the auth code and returns the refresh token', async () => {
  let seen: { url: string; method: string; body: string; contentType: string } | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    seen = {
      url: String(input),
      method: init?.method ?? 'GET',
      body: String(init?.body ?? ''),
      contentType: new Headers(init?.headers).get('content-type') ?? '',
    };
    return Response.json({ refresh_token: 'refresh-1', access_token: 'access-1' });
  };

  const result = await exchangeCodeForRefreshToken(config, 'code-1', fetchImpl);
  assert.deepEqual(result, { ok: true, refreshToken: 'refresh-1' });
  assert.ok(seen);
  assert.equal(seen.url, 'https://oauth2.googleapis.com/token');
  assert.equal(seen.method, 'POST');
  assert.equal(seen.contentType, 'application/x-www-form-urlencoded');
  const params = new URLSearchParams(seen.body);
  assert.equal(params.get('code'), 'code-1');
  assert.equal(params.get('client_id'), 'client-id');
  assert.equal(params.get('client_secret'), 'client-secret');
  assert.equal(params.get('redirect_uri'), config.redirectUri);
  assert.equal(params.get('grant_type'), 'authorization_code');
});

test('exchangeCodeForRefreshToken reports a missing refresh token and a failed response', async () => {
  const noRefresh: typeof fetch = async () => Response.json({ access_token: 'only' });
  assert.deepEqual(await exchangeCodeForRefreshToken(config, 'code', noRefresh), {
    ok: false,
    error: 'missing_refresh_token',
  });

  const failed: typeof fetch = async () => new Response('nope', { status: 400 });
  assert.deepEqual(await exchangeCodeForRefreshToken(config, 'code', failed), {
    ok: false,
    error: 'token_exchange_failed',
  });
});

test('refreshAccessToken exchanges the stored refresh token for an access token', async () => {
  let params = new URLSearchParams();
  const fetchImpl: typeof fetch = async (_input, init) => {
    params = new URLSearchParams(String(init?.body ?? ''));
    return Response.json({ access_token: 'access-2' });
  };

  assert.deepEqual(await refreshAccessToken(config, 'refresh-1', fetchImpl), {
    ok: true,
    accessToken: 'access-2',
  });
  assert.equal(params.get('grant_type'), 'refresh_token');
  assert.equal(params.get('refresh_token'), 'refresh-1');
  assert.equal(params.get('client_id'), 'client-id');
  assert.equal(params.get('client_secret'), 'client-secret');
});

test('refreshAccessToken fails when Google rejects the refresh token', async () => {
  const fetchImpl: typeof fetch = async () => new Response('no', { status: 401 });
  assert.deepEqual(await refreshAccessToken(config, 'refresh-1', fetchImpl), {
    ok: false,
    error: 'token_exchange_failed',
  });
});

test('listUpcomingGoogleEvents reads the primary calendar for 14 days and follows a page', async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push(url);
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer access-2');
    if (!url.includes('pageToken')) {
      return Response.json({
        items: [
          {
            id: 'a',
            summary: 'A',
            start: { dateTime: '2026-12-06T01:00:00.000Z' },
            end: { dateTime: '2026-12-06T02:00:00.000Z' },
          },
        ],
        nextPageToken: 'p2',
      });
    }
    return Response.json({
      items: [{ id: 'b', summary: 'B', start: { date: '2026-12-07' }, end: { date: '2026-12-08' } }],
    });
  };

  const result = await listUpcomingGoogleEvents({
    accessToken: 'access-2',
    calendarId: 'primary',
    now: new Date('2026-12-06T00:00:00.000Z'),
    fetchImpl,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(
    result.events.map((event) => event.id),
    ['google_a', 'google_b'],
  );
  assert.equal(calls.length, 2);
  const first = new URL(calls[0]!);
  assert.equal(first.origin + first.pathname, 'https://www.googleapis.com/calendar/v3/calendars/primary/events');
  assert.equal(first.searchParams.get('timeMin'), '2026-12-06T00:00:00.000Z');
  assert.equal(first.searchParams.get('timeMax'), '2026-12-20T00:00:00.000Z');
  assert.equal(first.searchParams.get('singleEvents'), 'true');
  assert.equal(first.searchParams.get('orderBy'), 'startTime');
  assert.equal(new URL(calls[1]!).searchParams.get('pageToken'), 'p2');
});

test('selectSchedulesForExport skips google-sourced, already-exported, and past events', () => {
  const nowISO = '2026-12-06T00:00:00.000Z';
  const selected = selectSchedulesForExport(
    [
      { id: 'past', title: 'Old', startsAt: '2026-12-01T10:00:00.000Z', endsAt: '2026-12-01T11:00:00.000Z' },
      { id: 'g', title: 'G', startsAt: '2026-12-07T10:00:00.000Z', endsAt: '2026-12-07T11:00:00.000Z', source: 'google' },
      {
        id: 'done',
        title: 'Done',
        startsAt: '2026-12-07T10:00:00.000Z',
        endsAt: '2026-12-07T11:00:00.000Z',
        googleEventId: 'gcal_1',
      },
      { id: 'local', title: 'Gym', startsAt: '2026-12-07T07:00:00.000Z', endsAt: '2026-12-07T08:00:00.000Z' },
    ],
    nowISO,
  );
  assert.deepEqual(selected.map((s) => s.id), ['local']);
});

test('markSchedulesExported stamps googleEventId on matching ids', () => {
  const marked = markSchedulesExported(
    [{ id: 'local', title: 'Gym' }, { id: 'other', title: 'X' }],
    [{ id: 'local', googleEventId: 'evt_9' }],
  );
  assert.equal(marked.ok, true);
  if (!marked.ok) return;
  assert.equal((marked.schedules[0] as { googleEventId?: string }).googleEventId, 'evt_9');
  assert.equal((marked.schedules[1] as { googleEventId?: string }).googleEventId, undefined);
});

test('listUpcomingGoogleEvents encodes a calendar id and fails closed on a Google error', async () => {
  const okFetch: typeof fetch = async (input) => {
    assert.equal(
      new URL(String(input)).pathname,
      '/calendar/v3/calendars/team%40group.calendar.google.com/events',
    );
    return Response.json({ items: [] });
  };
  const listed = await listUpcomingGoogleEvents({
    accessToken: 'access-2',
    calendarId: 'team@group.calendar.google.com',
    now: new Date('2026-12-06T00:00:00.000Z'),
    fetchImpl: okFetch,
  });
  assert.deepEqual(listed, { ok: true, events: [] });

  const failed: typeof fetch = async () => new Response('no', { status: 401 });
  assert.deepEqual(
    await listUpcomingGoogleEvents({
      accessToken: 'access-2',
      calendarId: 'primary',
      now: new Date('2026-12-06T00:00:00.000Z'),
      fetchImpl: failed,
    }),
    { ok: false, error: 'google_request_failed' },
  );
});
