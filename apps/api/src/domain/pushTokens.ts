export type PushTokenRecord = {
  token: string;
  platform: 'ios' | 'android' | 'web' | 'unknown';
  updatedAt: string;
};

export function normalizePushTokens(raw: unknown): PushTokenRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: PushTokenRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const token = (item as { token?: unknown }).token;
    const platform = (item as { platform?: unknown }).platform;
    const updatedAt = (item as { updatedAt?: unknown }).updatedAt;
    if (typeof token !== 'string' || token.trim().length < 8) continue;
    const plat =
      platform === 'ios' || platform === 'android' || platform === 'web' || platform === 'unknown'
        ? platform
        : 'unknown';
    out.push({
      token: token.trim(),
      platform: plat,
      updatedAt: typeof updatedAt === 'string' ? updatedAt : new Date(0).toISOString(),
    });
  }
  return out;
}

export function upsertPushToken(
  existing: unknown,
  input: { token: string; platform: PushTokenRecord['platform']; nowISO: string },
): PushTokenRecord[] {
  const token = input.token.trim();
  const list = normalizePushTokens(existing).filter((row) => row.token !== token);
  list.push({ token, platform: input.platform, updatedAt: input.nowISO });
  return list.slice(-5);
}

export type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
};

/** Build Expo Push API payloads; caller sends if EXPO_ACCESS_TOKEN / network available. */
export function buildExpoPushMessages(
  tokens: PushTokenRecord[],
  content: { title: string; body: string; data?: Record<string, string> },
): ExpoPushMessage[] {
  return tokens.map((row) => ({
    to: row.token,
    title: content.title,
    body: content.body,
    data: content.data,
  }));
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export async function sendExpoPushMessages(
  messages: ExpoPushMessage[],
  fetchImpl: typeof fetch = fetch,
  accessToken: string | undefined = process.env.EXPO_ACCESS_TOKEN,
): Promise<{ ok: true; sent: number } | { ok: false; error: 'empty' | 'push_failed' }> {
  if (messages.length === 0) return { ok: false, error: 'empty' };
  const headers: Record<string, string> = {
    accept: 'application/json',
    'accept-encoding': 'gzip, deflate',
    'content-type': 'application/json',
  };
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  const res = await fetchImpl(EXPO_PUSH_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(messages),
  });
  if (!res.ok) return { ok: false, error: 'push_failed' };
  return { ok: true, sent: messages.length };
}
