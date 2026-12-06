import assert from 'node:assert/strict';
import test from 'node:test';

import { buildCodex, codexUnlockHints } from './codex.ts';

test('buildCodex marks skins by level and stickers by ownership', () => {
  const snap = buildCodex({
    level: 6,
    stickers: ['sticker_spark'],
    longestStreak: 7,
    diaryCount: 2,
  });
  assert.equal(snap.skins.find((s) => s.id === 'default')?.owned, true);
  assert.equal(snap.skins.find((s) => s.id === 'quest_glow')?.owned, true);
  assert.equal(snap.skins.find((s) => s.id === 'friend_ribbon')?.owned, false);
  assert.equal(snap.stickers.find((s) => s.id === 'sticker_spark')?.owned, true);
  assert.equal(snap.stickers.find((s) => s.id === 'sticker_flame')?.owned, false);
  assert.equal(snap.longestStreak, 7);
  assert.equal(snap.diaryCount, 2);
});

test('codexUnlockHints lists upcoming unlocks', () => {
  const hints = codexUnlockHints(5);
  assert.ok(hints.length >= 1);
  assert.match(hints[0], /^Lv/);
});
