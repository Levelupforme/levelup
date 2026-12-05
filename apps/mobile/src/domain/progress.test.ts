import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem } from './schedule.ts';
import { STREAK_THRESHOLD, todayProgress } from './progress.ts';

test('STREAK_THRESHOLD is 70 percent', () => {
  assert.equal(STREAK_THRESHOLD, 0.7);
});

test('todayProgress computes rate from completed over total', () => {
  const a = createScheduleItem({
    title: 'A',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T08:00:00.000Z',
    endsAt: '2026-12-06T09:00:00.000Z',
  });
  const b = {
    ...createScheduleItem({
      title: 'B',
      kind: 'event',
      category: 'work',
      startsAt: '2026-12-06T10:00:00.000Z',
      endsAt: '2026-12-06T11:00:00.000Z',
    }),
    status: 'completed' as const,
  };
  const p = todayProgress([a, b], '2026-12-06');
  assert.equal(p.total, 2);
  assert.equal(p.completed, 1);
  assert.equal(p.left, 1);
  assert.equal(p.rate, 0.5);
});

test('todayProgress excludes skipped items from the rate denominator', () => {
  const skipped = {
    ...createScheduleItem({
      title: 'Skip',
      kind: 'event',
      category: 'personal',
      startsAt: '2026-12-06T08:00:00.000Z',
      endsAt: '2026-12-06T09:00:00.000Z',
    }),
    status: 'skipped' as const,
  };
  const done = {
    ...createScheduleItem({
      title: 'Done',
      kind: 'event',
      category: 'work',
      startsAt: '2026-12-06T10:00:00.000Z',
      endsAt: '2026-12-06T11:00:00.000Z',
    }),
    status: 'completed' as const,
  };
  const p = todayProgress([skipped, done], '2026-12-06');
  assert.equal(p.total, 2);
  assert.equal(p.eligible, 1);
  assert.equal(p.completed, 1);
  assert.equal(p.rate, 1);
});
