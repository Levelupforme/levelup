import assert from 'node:assert/strict';
import test from 'node:test';
import { beginGoogleConnect, runGoogleExport, runGoogleImport } from './googleCalendar.ts';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('beginGoogleConnect opens the https auth url from the API', async () => {
  let opened = '';
  const result = await beginGoogleConnect(
    async () => jsonResponse(200, { url: 'https://accounts.google.com/o/oauth2/v2/auth?state=user_1' }),
    async (url) => {
      opened = url;
    },
  );
  assert.deepEqual(result, { ok: true });
  assert.equal(opened, 'https://accounts.google.com/o/oauth2/v2/auth?state=user_1');
});

test('beginGoogleConnect explains a missing Google server config and does not open a url', async () => {
  let opened = false;
  const result = await beginGoogleConnect(
    async () => jsonResponse(501, { error: 'google_not_configured' }),
    async () => {
      opened = true;
    },
  );
  assert.deepEqual(result, { ok: false, message: '서버에 Google 설정이 없어요' });
  assert.equal(opened, false);
});

test('beginGoogleConnect refuses a non-https auth url', async () => {
  let opened = false;
  const result = await beginGoogleConnect(
    async () => jsonResponse(200, { url: 'javascript:alert(1)' }),
    async () => {
      opened = true;
    },
  );
  assert.deepEqual(result, { ok: false, message: '캘린더 연동을 시작하지 못했어요.' });
  assert.equal(opened, false);
});

test('runGoogleImport syncs local schedules before import and pulls the merge afterward', async () => {
  const order: string[] = [];
  const result = await runGoogleImport(
    async () => {
      order.push('import');
      return jsonResponse(200, { imported: 2 });
    },
    async () => {
      order.push('sync');
    },
  );
  assert.deepEqual(result, { ok: true, imported: 2 });
  assert.deepEqual(order, ['sync', 'import', 'sync']);
});

test('runGoogleImport explains when Google is not linked or not configured', async () => {
  const unlinked = await runGoogleImport(
    async () => jsonResponse(400, { error: 'google_not_linked' }),
    async () => undefined,
  );
  assert.deepEqual(unlinked, { ok: false, message: '먼저 Google 캘린더를 연동해 주세요.' });

  const unconfigured = await runGoogleImport(
    async () => jsonResponse(501, { error: 'google_not_configured' }),
    async () => undefined,
  );
  assert.deepEqual(unconfigured, { ok: false, message: '서버에 Google 설정이 없어요' });
});

test('runGoogleImport does not import when the pre-sync fails', async () => {
  let requested = false;
  const result = await runGoogleImport(
    async () => {
      requested = true;
      return jsonResponse(200, { imported: 1 });
    },
    async () => {
      throw new Error('sync failed');
    },
  );
  assert.equal(requested, false);
  assert.deepEqual(result, { ok: false, message: '일정을 맞춘 뒤 가져오지 못했어요.' });
});

test('runGoogleImport reports when the imported schedules cannot be pulled', async () => {
  let calls = 0;
  const result = await runGoogleImport(
    async () => jsonResponse(200, { imported: 1 }),
    async () => {
      calls += 1;
      if (calls === 2) throw new Error('pull failed');
    },
  );
  assert.deepEqual(result, { ok: false, message: '가져왔지만 기기에 반영하지 못했어요.' });
});

test('runGoogleExport syncs then posts export count then pulls stamps', async () => {
  const order: string[] = [];
  const result = await runGoogleExport(
    async () => {
      order.push('export');
      return jsonResponse(200, { exported: 3 });
    },
    async () => {
      order.push('sync');
    },
  );
  assert.deepEqual(result, { ok: true, exported: 3 });
  assert.deepEqual(order, ['sync', 'export', 'sync']);
});

test('runGoogleExport explains not linked', async () => {
  const result = await runGoogleExport(
    async () => jsonResponse(400, { error: 'google_not_linked' }),
    async () => undefined,
  );
  assert.deepEqual(result, { ok: false, message: '먼저 Google 캘린더를 연동해 주세요.' });
});
