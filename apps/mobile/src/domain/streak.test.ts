import assert from 'node:assert/strict';
import test from 'node:test';
import { initialStreakState, settleStreak } from './streak.ts';

test('settleStreak increments when rate >= 0.7', () => {
  const r = settleStreak(initialStreakState(), '2026-12-05', 0.7);
  assert.equal(r.state.current, 1);
  assert.equal(r.state.longest, 1);
  assert.equal(r.didIncrement, true);
  assert.equal(r.state.lastSettledDayISO, '2026-12-05');
});

test('settleStreak resets when rate below threshold', () => {
  const base = settleStreak(initialStreakState(), '2026-12-04', 1).state;
  const r = settleStreak(base, '2026-12-05', 0.5);
  assert.equal(r.state.current, 0);
  assert.equal(r.state.longest, 1);
  assert.equal(r.didIncrement, false);
});

test('settleStreak is idempotent for same day', () => {
  const once = settleStreak(initialStreakState(), '2026-12-05', 1).state;
  const twice = settleStreak(once, '2026-12-05', 1);
  assert.equal(twice.state.current, 1);
  assert.equal(twice.didIncrement, false);
});

test('milestones fire once at 3', () => {
  let state = initialStreakState();
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
    state = settleStreak(state, day, 1).state;
  }
  const hit = settleStreak(initialStreakState(), '2026-12-01', 1);
  // build to 3:
  let s = initialStreakState();
  let last = settleStreak(s, '2026-12-01', 1);
  last = settleStreak(last.state, '2026-12-02', 1);
  last = settleStreak(last.state, '2026-12-03', 1);
  assert.deepEqual(last.newMilestones, [3]);
  assert.ok(last.state.claimedMilestones.includes(3));
});
