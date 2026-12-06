import assert from 'node:assert/strict';
import test from 'node:test';

import { buildExpoPushMessages, normalizePushTokens, upsertPushToken } from './pushTokens.ts';

test('upsertPushToken replaces same token and caps at 5', () => {
  let list = upsertPushToken([], { token: 'token-aaaa', platform: 'ios', nowISO: '2026-12-06T00:00:00.000Z' });
  assert.equal(list.length, 1);
  list = upsertPushToken(list, {
    token: 'token-aaaa',
    platform: 'ios',
    nowISO: '2026-12-06T01:00:00.000Z',
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].updatedAt, '2026-12-06T01:00:00.000Z');
  for (let i = 0; i < 6; i += 1) {
    list = upsertPushToken(list, {
      token: `token-bbbb-${i}`,
      platform: 'android',
      nowISO: `2026-12-06T0${i}:00:00.000Z`,
    });
  }
  assert.equal(list.length, 5);
});

test('normalizePushTokens drops junk', () => {
  assert.deepEqual(normalizePushTokens(null), []);
  assert.deepEqual(normalizePushTokens([{ token: 'x' }]), []);
  assert.equal(normalizePushTokens([{ token: 'token-ok-enough', platform: 'ios', updatedAt: 't' }]).length, 1);
});

test('buildExpoPushMessages maps tokens', () => {
  const msgs = buildExpoPushMessages(
    [{ token: 'ExponentPushToken[abc]', platform: 'ios', updatedAt: 't' }],
    { title: 'Hi', body: 'Body' },
  );
  assert.deepEqual(msgs, [{ to: 'ExponentPushToken[abc]', title: 'Hi', body: 'Body', data: undefined }]);
});
