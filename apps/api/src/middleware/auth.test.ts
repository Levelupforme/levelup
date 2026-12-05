import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { signUserToken } from '../auth/jwt.ts';
import { requireAuth, type AuthVars } from './auth.ts';

function protectedApp() {
  const app = new Hono<{ Variables: AuthVars }>();
  app.use('/protected', requireAuth);
  app.get('/protected', (c) => c.json({ userId: c.get('userId') }));
  return app;
}

test('requireAuth rejects a missing bearer token', async () => {
  const res = await protectedApp().request('/protected');
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'unauthorized' });
});

test('requireAuth rejects a malformed bearer token', async () => {
  const res = await protectedApp().request('/protected', {
    headers: { authorization: 'Bearer not-a-jwt' },
  });
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'unauthorized' });
});

test('requireAuth sets userId from a valid bearer token', async () => {
  const token = await signUserToken('user_abc');
  const res = await protectedApp().request('/protected', {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { userId: 'user_abc' });
});
