import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOND_WEEKLY_CHECK,
  POINTS_DAILY_REVIEW,
  POINTS_WEEKLY_CHECK,
  XP_DAILY_REVIEW,
  XP_DIARY,
  XP_WEEKLY_CHECK,
  applyXp,
  isUnlocked,
  levelFromXp,
  unlocksForLevel,
  xpToNextLevel,
} from './xp.ts';

test('levelFromXp uses cumulative thresholds', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(99), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(250), 3);
  assert.equal(levelFromXp(3200), 10);
  assert.equal(levelFromXp(4000), 11);
});

test('review and diary rewards stay locked', () => {
  assert.equal(XP_DAILY_REVIEW, 25);
  assert.equal(POINTS_DAILY_REVIEW, 5);
  assert.equal(XP_WEEKLY_CHECK, 40);
  assert.equal(POINTS_WEEKLY_CHECK, 10);
  assert.equal(BOND_WEEKLY_CHECK, 3);
  assert.equal(XP_DIARY, 15);
});

test('applyXp never goes below 0', () => {
  assert.equal(applyXp(5, -10), 0);
  assert.equal(applyXp(5, 10), 15);
});

test('xpToNextLevel reports progress into current level', () => {
  const p = xpToNextLevel(100);
  assert.equal(p.level, 2);
  assert.equal(p.intoLevel, 0);
  assert.equal(p.need, 150);
});

test('unlocksForLevel includes weekly_plan at 3', () => {
  const ids = unlocksForLevel(3).map((u) => u.id);
  assert.ok(ids.includes('weekly_plan'));
  assert.equal(isUnlocked(2, 'weekly_plan'), false);
  assert.equal(isUnlocked(3, 'weekly_plan'), true);
});
