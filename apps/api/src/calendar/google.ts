const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_READONLY_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const IMPORT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_EVENT_PAGES = 10;

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

export type GoogleScheduleItem = {
  id: string;
  title: string;
  kind: 'event';
  category: 'personal';
  startsAt: string;
  endsAt: string;
  status: 'pending';
  completedAt: null;
  source: 'google';
};

type GoogleEvent = {
  id?: string;
  status?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

type TokenResult =
  | { ok: true; refreshToken: string }
  | { ok: false; error: 'missing_refresh_token' | 'token_exchange_failed' };

type AccessResult = { ok: true; accessToken: string } | { ok: false; error: 'token_exchange_failed' };

type ListResult = { ok: true; events: GoogleScheduleItem[] } | { ok: false; error: 'google_request_failed' };

export function readGoogleConfig(env: Record<string, string | undefined> = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET;
  const redirectUri = env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleAuthUrl(input: { clientId: string; redirectUri: string; state: string }): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set('client_id', input.clientId);
  url.searchParams.set('redirect_uri', input.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', CALENDAR_READONLY_SCOPE);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', input.state);
  return url.toString();
}

export function googleImportWindow(now: Date): { timeMin: string; timeMax: string } {
  return {
    timeMin: now.toISOString(),
    timeMax: new Date(now.getTime() + IMPORT_WINDOW_MS).toISOString(),
  };
}

function eventInstant(point?: { dateTime?: string; date?: string }): string | null {
  if (!point) return null;
  if (point.dateTime) {
    const parsed = Date.parse(point.dateTime);
    if (Number.isNaN(parsed)) return null;
    return new Date(parsed).toISOString();
  }
  if (point.date && /^\d{4}-\d{2}-\d{2}$/.test(point.date)) return `${point.date}T00:00:00.000Z`;
  return null;
}

export function mapGoogleEvents(events: GoogleEvent[]): GoogleScheduleItem[] {
  const items: GoogleScheduleItem[] = [];
  for (const event of events) {
    if (!event.id || event.status === 'cancelled') continue;
    const startsAt = eventInstant(event.start);
    if (!startsAt) continue;
    const title = event.summary?.trim() || '제목 없음';
    items.push({
      id: `google_${event.id}`,
      title,
      kind: 'event',
      category: 'personal',
      startsAt,
      endsAt: eventInstant(event.end) ?? startsAt,
      status: 'pending',
      completedAt: null,
      source: 'google',
    });
  }
  return items;
}

export function mergeGoogleSchedules(
  existing: unknown,
  imported: GoogleScheduleItem[],
): { ok: true; schedules: unknown[] } | { ok: false } {
  if (existing == null) return { ok: true, schedules: imported };
  if (!Array.isArray(existing)) return { ok: false };
  const local = existing.filter((item) => {
    if (!item || typeof item !== 'object') return true;
    return (item as { source?: unknown }).source !== 'google';
  });
  return { ok: true, schedules: [...local, ...imported] };
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function postToken(
  body: URLSearchParams,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; payload: unknown } | { ok: false }> {
  const res = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return { ok: false };
  return { ok: true, payload: await readJson(res) };
}

export async function exchangeCodeForRefreshToken(
  config: GoogleConfig,
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TokenResult> {
  const posted = await postToken(
    new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
    fetchImpl,
  );
  if (!posted.ok) return { ok: false, error: 'token_exchange_failed' };
  const refreshToken =
    posted.payload && typeof posted.payload === 'object'
      ? (posted.payload as { refresh_token?: unknown }).refresh_token
      : undefined;
  if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
    return { ok: false, error: 'missing_refresh_token' };
  }
  return { ok: true, refreshToken };
}

export async function refreshAccessToken(
  config: GoogleConfig,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<AccessResult> {
  const posted = await postToken(
    new URLSearchParams({
      refresh_token: refreshToken,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'refresh_token',
    }),
    fetchImpl,
  );
  if (!posted.ok) return { ok: false, error: 'token_exchange_failed' };
  const accessToken =
    posted.payload && typeof posted.payload === 'object'
      ? (posted.payload as { access_token?: unknown }).access_token
      : undefined;
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    return { ok: false, error: 'token_exchange_failed' };
  }
  return { ok: true, accessToken };
}

export async function listUpcomingGoogleEvents(input: {
  accessToken: string;
  calendarId: string;
  now: Date;
  fetchImpl?: typeof fetch;
}): Promise<ListResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const window = googleImportWindow(input.now);
  const events: GoogleEvent[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_EVENT_PAGES; page += 1) {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(input.calendarId)}/events`,
    );
    url.searchParams.set('timeMin', window.timeMin);
    url.searchParams.set('timeMax', window.timeMax);
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('maxResults', '250');
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const res = await fetchImpl(url, { headers: { authorization: `Bearer ${input.accessToken}` } });
    if (!res.ok) return { ok: false, error: 'google_request_failed' };
    const payload = await readJson(res);
    const items =
      payload && typeof payload === 'object' ? (payload as { items?: unknown }).items : undefined;
    if (Array.isArray(items)) events.push(...(items as GoogleEvent[]));
    const next =
      payload && typeof payload === 'object'
        ? (payload as { nextPageToken?: unknown }).nextPageToken
        : undefined;
    pageToken = typeof next === 'string' && next.length > 0 ? next : undefined;
    if (!pageToken) break;
  }

  return { ok: true, events: mapGoogleEvents(events) };
}
