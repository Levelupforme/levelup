import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.ts';

test('GET /health returns ok', async () => {
  const app = createApp();
  const res = await app.request('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});
