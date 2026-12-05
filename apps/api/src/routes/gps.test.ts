import assert from 'node:assert/strict';
import test from 'node:test';

import { signUserToken } from '../auth/jwt.ts';
import { createApp } from '../app.ts';

test('POST /v1/gps/dwell requires a bearer token', async () => {
  const app = createApp();
  const res = await app.request('http://localhost/v1/gps/dwell', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ samples: [], place: {} }),
  });
  assert.equal(res.status, 401);
});

test('POST /v1/gps/dwell rejects an invalid body', async () => {
  const app = createApp();
  const token = await signUserToken('user_1');
  const res = await app.request('http://localhost/v1/gps/dwell', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ samples: [] }),
  });
  assert.equal(res.status, 400);
});

test('POST /v1/gps/dwell reports satisfied for a continuous stay', async () => {
  const app = createApp();
  const token = await signUserToken('user_1');
  const t0 = Date.UTC(2025, 11, 1, 10, 0, 0);
  const samples = [];
  for (let m = 0; m <= 15; m += 1) {
    samples.push({ lat: 37.5665, lng: 126.978, atMs: t0 + m * 60_000 });
  }
  const res = await app.request('http://localhost/v1/gps/dwell', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      samples,
      place: { lat: 37.5665, lng: 126.978, radiusM: 100, dwellMinutes: 15 },
    }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; satisfied: boolean };
  assert.equal(body.ok, true);
  assert.equal(body.satisfied, true);
});
