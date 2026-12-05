import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPublicProfile,
  friendCodeFromId,
  isValidFriendCode,
  normalizeFriendCode,
} from './friendCode.ts';

test('friendCodeFromId is stable and 8 chars', () => {
  const a = friendCodeFromId('user_abc');
  const b = friendCodeFromId('user_abc');
  assert.equal(a, b);
  assert.equal(a.length, 8);
  assert.equal(isValidFriendCode(a), true);
});

test('normalizeFriendCode uppercases and strips junk', () => {
  assert.equal(normalizeFriendCode(' ab-cd_12 '), 'ABCD12');
});

test('buildPublicProfile exposes code and stickers', () => {
  const profile = buildPublicProfile({
    userId: 'u1',
    level: 9,
    stickers: ['streak-7'],
    displayName: 'Chris',
  });
  assert.equal(profile.displayName, 'Chris');
  assert.equal(profile.level, 9);
  assert.equal(profile.stickers[0], 'streak-7');
  assert.equal(profile.code.length, 8);
});
