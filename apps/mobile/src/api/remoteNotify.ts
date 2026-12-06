export async function runTestPush(
  request: () => Promise<Response>,
): Promise<{ ok: true; sent: number } | { ok: false; message: string }> {
  let res: Response;
  try {
    res = await request();
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
  if (res.status === 400) return { ok: false, message: '등록된 푸시 토큰이 없어요. 알림 권한을 확인해 주세요.' };
  if (res.status === 501) return { ok: false, message: '푸시 서버 설정이 없어요.' };
  if (!res.ok) return { ok: false, message: '테스트 푸시를 보내지 못했어요.' };

  let sent = 0;
  try {
    const body = (await res.json()) as { sent?: unknown };
    if (typeof body.sent === 'number') sent = body.sent;
  } catch {
    sent = 0;
  }
  return { ok: true, sent };
}
