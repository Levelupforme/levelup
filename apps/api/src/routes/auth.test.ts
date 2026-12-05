import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyUserToken } from '../auth/jwt.ts';
import { createApp } from '../app.ts';
import { prisma } from '../db.ts';

async function postDevice(body: string) {
  return createApp().request('/v1/auth/device', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
}

test('POST /v1/auth/device rejects an invalid device id', async () => {
  const res = await postDevice(JSON.stringify({ deviceId: 'ab' }));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid_body' });
});

test('POST /v1/auth/device rejects a non-json body', async () => {
  const res = await postDevice('not-json');
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid_body' });
});

test('POST /v1/auth/device upserts a user and returns a token', async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip('DATABASE_URL is not set');
    return;
  }

  const deviceId = `phase4-task3-${crypto.randomUUID()}`;
  try {
    const res = await postDevice(JSON.stringify({ deviceId }));
    assert.equal(res.status, 200);
    const body = (await res.json()) as { token: string; userId: string };
    assert.equal(typeof body.userId, 'string');
    assert.equal(body.userId.length > 0, true);
    assert.equal(await verifyUserToken(body.token), body.userId);

    const again = await postDevice(JSON.stringify({ deviceId }));
    assert.equal(again.status, 200);
    const second = (await again.json()) as { userId: string };
    assert.equal(second.userId, body.userId);
  } finally {
    await prisma.user.deleteMany({ where: { deviceId } });
  }
});

test.after(async () => {
  await prisma.$disconnect();
});
