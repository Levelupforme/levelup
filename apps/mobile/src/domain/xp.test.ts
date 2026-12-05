import assert from 'node:assert/strict';
import test from 'node:test';
import {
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
