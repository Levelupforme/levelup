import assert from 'node:assert/strict';
import test from 'node:test';

import { runTestPush } from './remoteNotify.ts';

test('runTestPush returns sent count', async () => {
  const result = await runTestPush(async () =>
    new Response(JSON.stringify({ ok: true, sent: 2 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
  assert.deepEqual(result, { ok: true, sent: 2 });
});

test('runTestPush explains missing tokens', async () => {
  const result = await runTestPush(async () => new Response('{}', { status: 400 }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.message, /토큰/);
});
