import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.ts';

test('GET /health returns ok', async () => {
  const app = createApp();
  const res = await app.request('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test('production CORS allows only configured origins', async () => {
  const previousEnv = process.env.NODE_ENV;
  const previousOrigins = process.env.CORS_ALLOWED_ORIGINS;
  process.env.NODE_ENV = 'production';
  process.env.CORS_ALLOWED_ORIGINS = 'https://app.example.com, https://second.example.com';
  try {
    const app = createApp();
    for (const [origin, expected] of [
      ['https://app.example.com', 'https://app.example.com'],
      ['https://other.example.com', null],
    ] as const) {
      const res = await app.request('/health', { headers: { origin } });
      assert.equal(res.headers.get('access-control-allow-origin'), expected);
    }
    delete process.env.CORS_ALLOWED_ORIGINS;
    const unconfigured = await createApp().request('/health', {
      headers: { origin: 'https://app.example.com' },
    });
    assert.equal(unconfigured.headers.get('access-control-allow-origin'), null);
  } finally {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
    if (previousOrigins === undefined) delete process.env.CORS_ALLOWED_ORIGINS;
    else process.env.CORS_ALLOWED_ORIGINS = previousOrigins;
  }
});
