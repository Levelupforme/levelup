const NOT_CONFIGURED = '서버에 Google 설정이 없어요';

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function connectFailureMessage(status: number): string {
  if (status === 501) return NOT_CONFIGURED;
  return '캘린더 연동을 시작하지 못했어요.';
}

function importFailureMessage(status: number): string {
  if (status === 501) return NOT_CONFIGURED;
  if (status === 400) return '먼저 Google 캘린더를 연동해 주세요.';
  return '가져오지 못했어요. 다시 시도해 주세요.';
}

function exportFailureMessage(status: number): string {
  if (status === 501) return NOT_CONFIGURED;
  if (status === 400) return '먼저 Google 캘린더를 연동해 주세요.';
  return '내보내지 못했어요. 다시 시도해 주세요.';
}

function httpsUrl(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const url = (body as { url?: unknown }).url;
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  return url;
}

export async function beginGoogleConnect(
  request: () => Promise<Response>,
  openURL: (url: string) => Promise<unknown>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  let res: Response;
  try {
    res = await request();
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
  if (!res.ok) return { ok: false, message: connectFailureMessage(res.status) };
  const url = httpsUrl(await readJson(res));
  if (!url) return { ok: false, message: '캘린더 연동을 시작하지 못했어요.' };
  try {
    await openURL(url);
  } catch {
    return { ok: false, message: '연동 창을 열지 못했어요.' };
  }
  return { ok: true };
}

export async function runGoogleImport(
  request: () => Promise<Response>,
  sync: () => Promise<void>,
): Promise<{ ok: true; imported: number } | { ok: false; message: string }> {
  try {
    await sync();
  } catch {
    return { ok: false, message: '일정을 맞춘 뒤 가져오지 못했어요.' };
  }

  let res: Response;
  try {
    res = await request();
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
  if (!res.ok) return { ok: false, message: importFailureMessage(res.status) };

  const body = await readJson(res);
  const imported =
    body && typeof body === 'object' && typeof (body as { imported?: unknown }).imported === 'number'
      ? (body as { imported: number }).imported
      : 0;

  try {
    await sync();
  } catch {
    return { ok: false, message: '가져왔지만 기기에 반영하지 못했어요.' };
  }
  return { ok: true, imported };
}

export async function runGoogleExport(
  request: () => Promise<Response>,
  sync: () => Promise<void>,
): Promise<{ ok: true; exported: number } | { ok: false; message: string }> {
  try {
    await sync();
  } catch {
    return { ok: false, message: '일정을 맞춘 뒤 내보내지 못했어요.' };
  }

  let res: Response;
  try {
    res = await request();
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
  if (!res.ok) return { ok: false, message: exportFailureMessage(res.status) };

  const body = await readJson(res);
  const exported =
    body && typeof body === 'object' && typeof (body as { exported?: unknown }).exported === 'number'
      ? (body as { exported: number }).exported
      : 0;

  try {
    await sync();
  } catch {
    return { ok: false, message: '내보냈지만 기기에 반영하지 못했어요.' };
  }
  return { ok: true, exported };
}
