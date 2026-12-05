import assert from 'node:assert/strict';
import test from 'node:test';

import { signUserToken } from '../auth/jwt.ts';
import { createApp } from '../app.ts';

test('GET /v1/friends requires auth', async () => {
  const res = await createApp().request('/v1/friends');
  assert.equal(res.status, 401);
});

test('PUT /v1/public/me requires auth and validates body', async () => {
  const token = await signUserToken('u1');
  const bad = await createApp().request('/v1/public/me', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ code: 'x' }),
  });
  assert.equal(bad.status, 400);
});

test('GET /v1/public/:code is public and 404 when missing', async () => {
  const res = await createApp().request('/v1/public/ABCD2345');
  assert.equal(res.status, 404);
});
