import assert from 'node:assert/strict';
import test from 'node:test';
import { signUserToken } from '../auth/jwt.ts';
import { createApp } from '../app.ts';
import { prisma } from '../db.ts';

const resources = ['schedules', 'progress', 'reviews', 'quests'] as const;

type SyncBody = { data: unknown; updatedAt: string | null };

function syncRequest(path: string, method: 'GET' | 'PUT', token?: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  let payload: string | undefined;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  return createApp().request(path, { method, headers, body: payload });
}

async function withUser<T>(fn: (user: { token: string; userId: string }) => Promise<T>) {
  const deviceId = `phase4-task4-${crypto.randomUUID()}`;
  try {
    const res = await createApp().request('/v1/auth/device', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    });
    assert.equal(res.status, 200);
    const created = (await res.json()) as { token: string; userId: string };
    return await fn(created);
  } finally {
    await prisma.user.deleteMany({ where: { deviceId } });
  }
}

function skipWithoutDb(t: { skip: (message?: string) => void }) {
  if (process.env.DATABASE_URL) return false;
  t.skip('DATABASE_URL is not set');
  return true;
}

for (const resource of resources) {
  test(`GET /v1/${resource} requires a bearer token`, async () => {
    const res = await syncRequest(`/v1/${resource}`, 'GET');
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'unauthorized' });
  });

  test(`PUT /v1/${resource} requires a bearer token`, async () => {
    const res = await syncRequest(`/v1/${resource}`, 'PUT', undefined, { data: { ok: true } });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'unauthorized' });
  });
}

test('GET /v1/schedules rejects a malformed bearer token', async () => {
  const res = await createApp().request('/v1/schedules', {
    headers: { authorization: 'Bearer not-a-jwt' },
  });
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'unauthorized' });
});

test('POST /v1/auth/device stays public', async () => {
  const res = await createApp().request('/v1/auth/device', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ deviceId: 'ab' }),
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'invalid_body' });
});

test('PUT /v1/schedules rejects an invalid body', async () => {
  const token = await signUserToken('user_body');
  const missing = await syncRequest('/v1/schedules', 'PUT', token, { nope: true });
  assert.equal(missing.status, 400);
  assert.deepEqual(await missing.json(), { error: 'invalid_body' });

  const badDate = await syncRequest('/v1/schedules', 'PUT', token, {
    data: { ok: true },
    clientUpdatedAt: 'not-a-date',
  });
  assert.equal(badDate.status, 400);
  assert.deepEqual(await badDate.json(), { error: 'invalid_body' });

  const raw = await createApp().request('/v1/schedules', {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: 'not-json',
  });
  assert.equal(raw.status, 400);
  assert.deepEqual(await raw.json(), { error: 'invalid_body' });
});

test('GET is empty until PUT, then round-trips a replaced document', async (t) => {
  if (skipWithoutDb(t)) return;

  const samples = {
    schedules: [{ id: 'a', title: 'Gym' }],
    progress: { xp: 3, level: 1 },
    reviews: { entries: [{ id: 'r1', text: 'ok' }] },
    quests: [{ id: 'q1', title: 'Walk' }],
  } as const;
  const replacements = {
    schedules: [{ id: 'b', title: 'Read' }],
    progress: { xp: 9, level: 2 },
    reviews: { entries: [] },
    quests: [{ id: 'q2', title: 'Run' }],
  } as const;

  await withUser(async ({ token }) => {
    for (const resource of resources) {
      const empty = await syncRequest(`/v1/${resource}`, 'GET', token);
      assert.equal(empty.status, 404);
      assert.deepEqual(await empty.json(), { data: null, updatedAt: null });

      const created = await syncRequest(`/v1/${resource}`, 'PUT', token, { data: samples[resource] });
      assert.equal(created.status, 200);
      const createdBody = (await created.json()) as SyncBody;
      assert.deepEqual(createdBody.data, samples[resource]);
      assert.match(createdBody.updatedAt ?? '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

      const replaced = await syncRequest(`/v1/${resource}`, 'PUT', token, { data: replacements[resource] });
      assert.equal(replaced.status, 200);
      const replacedBody = (await replaced.json()) as SyncBody;
      assert.deepEqual(replacedBody.data, replacements[resource]);

      const fetched = await syncRequest(`/v1/${resource}`, 'GET', token);
      assert.equal(fetched.status, 200);
      assert.deepEqual(await fetched.json(), replacedBody);
    }
  });
});

test('PUT null data keeps a timestamp so the next GET is not an empty 404', async (t) => {
  if (skipWithoutDb(t)) return;

  await withUser(async ({ token }) => {
    const put = await syncRequest('/v1/reviews', 'PUT', token, { data: null });
    assert.equal(put.status, 200);
    const body = (await put.json()) as SyncBody;
    assert.equal(body.data, null);
    assert.equal(typeof body.updatedAt, 'string');

    const fetched = await syncRequest('/v1/reviews', 'GET', token);
    assert.equal(fetched.status, 200);
    assert.deepEqual(await fetched.json(), body);
  });
});

test('PUT uses a later clientUpdatedAt and ignores a past one', async (t) => {
  if (skipWithoutDb(t)) return;

  await withUser(async ({ token }) => {
    const future = '2099-01-02T03:04:05.000Z';
    const futureRes = await syncRequest('/v1/progress', 'PUT', token, {
      data: { xp: 1 },
      clientUpdatedAt: future,
    });
    assert.equal(futureRes.status, 200);
    const futureBody = (await futureRes.json()) as SyncBody;
    assert.equal(futureBody.updatedAt, future);

    const before = Date.now();
    const pastRes = await syncRequest('/v1/progress', 'PUT', token, {
      data: { xp: 2 },
      clientUpdatedAt: '2020-01-01T00:00:00.000Z',
    });
    const after = Date.now();
    assert.equal(pastRes.status, 200);
    const pastBody = (await pastRes.json()) as SyncBody & { data: { xp: number } };
    assert.equal(pastBody.data.xp, 2);
    const stamp = Date.parse(pastBody.updatedAt ?? '');
    assert.ok(stamp >= before && stamp <= after);
  });
});

test('sync documents stay scoped to the authenticated user', async (t) => {
  if (skipWithoutDb(t)) return;

  await withUser(async (owner) => {
    await withUser(async (other) => {
      const put = await syncRequest('/v1/schedules', 'PUT', owner.token, { data: { owner: 'a' } });
      assert.equal(put.status, 200);

      const hidden = await syncRequest('/v1/schedules', 'GET', other.token);
      assert.equal(hidden.status, 404);
      assert.deepEqual(await hidden.json(), { data: null, updatedAt: null });

      const mine = await syncRequest('/v1/schedules', 'GET', owner.token);
      assert.equal(mine.status, 200);
      assert.deepEqual(((await mine.json()) as SyncBody).data, { owner: 'a' });
    });
  });
});

test('GET and PUT for an unknown user are 404', async (t) => {
  if (skipWithoutDb(t)) return;

  const token = await signUserToken(`missing-${crypto.randomUUID()}`);
  const getRes = await syncRequest('/v1/schedules', 'GET', token);
  assert.equal(getRes.status, 404);
  assert.deepEqual(await getRes.json(), { data: null, updatedAt: null });

  const putRes = await syncRequest('/v1/schedules', 'PUT', token, { data: { a: 1 } });
  assert.equal(putRes.status, 404);
  assert.deepEqual(await putRes.json(), { error: 'not_found' });
});

test.after(async () => {
  await prisma.$disconnect();
});
