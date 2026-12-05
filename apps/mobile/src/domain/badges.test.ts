import assert from 'node:assert/strict';
import test from 'node:test';
import { BADGE_CATALOG, badgeSlots, milestoneBadgeIds, ownedBadges } from './badges.ts';

test('badge catalog covers milestone sticker ids', () => {
  const ids = new Set(BADGE_CATALOG.map((b) => b.id));
  for (const id of milestoneBadgeIds()) {
    assert.ok(ids.has(id), id);
  }
});

test('ownedBadges filters collected stickers', () => {
  const owned = ownedBadges(['sticker_spark', 'unknown']);
  assert.equal(owned.length, 1);
  assert.equal(owned[0]?.id, 'sticker_spark');
});

test('badgeSlots marks owned and locked', () => {
  const slots = badgeSlots(['sticker_flame']);
  assert.equal(slots.length, 4);
  assert.equal(slots.find((s) => s.id === 'sticker_flame')?.owned, true);
  assert.equal(slots.find((s) => s.id === 'sticker_spark')?.owned, false);
});
