import assert from 'node:assert/strict';
import test from 'node:test';
import * as jose from 'jose';
import { signUserToken, verifyUserToken } from './jwt.ts';

const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60;

test('signUserToken and verifyUserToken round-trip the user id', async () => {
  const token = await signUserToken('user_123');
  assert.equal(await verifyUserToken(token), 'user_123');

  const payload = jose.decodeJwt(token);
  assert.equal(payload.sub, 'user_123');
  assert.equal(typeof payload.iat, 'number');
  assert.equal(typeof payload.exp, 'number');
  assert.ok(Math.abs(payload.exp! - payload.iat! - THIRTY_DAYS_SEC) < 5);
});

test('verifyUserToken rejects a malformed token', async () => {
  await assert.rejects(() => verifyUserToken('not-a-jwt'));
});

test('verifyUserToken rejects a token signed with another secret', async () => {
  const token = await new jose.SignJWT({ sub: 'user_123' })
    .setProtectedHeader({ alg: 'HS256' })
    .sign(new TextEncoder().encode('other-secret'));
  await assert.rejects(() => verifyUserToken(token));
});

test('verifyUserToken rejects a token without a subject', async () => {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? 'dev-change-me');
  const token = await new jose.SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .sign(secret);
  await assert.rejects(() => verifyUserToken(token));
});
