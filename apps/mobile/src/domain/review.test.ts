import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem, type ScheduleItem } from './schedule.ts';
import { computeDayMetrics, createDailyReview } from './review.ts';

function item(
  title: string,
  startsAt: string,
  endsAt: string,
  patch: Partial<ScheduleItem> = {},
): ScheduleItem {
  return {
    ...createScheduleItem({
      title,
      kind: 'event',
      category: 'personal',
      startsAt,
      endsAt,
    }),
    ...patch,
  };
}

test('computeDayMetrics excludes skipped from eligible and sets plan rate when any remain', () => {
  const skipped = item('Skip', '2026-12-06T08:00:00.000Z', '2026-12-06T09:00:00.000Z', {
    status: 'skipped',
  });
  const pending = item('Open', '2026-12-06T09:00:00.000Z', '2026-12-06T10:00:00.000Z');
  const done = item('Done', '2026-12-06T10:00:00.000Z', '2026-12-06T11:00:00.000Z', {
    status: 'completed',
    completedAt: '2026-12-06T10:30:00.000Z',
  });
  const otherDay = item('Tomorrow', '2026-12-07T10:00:00.000Z', '2026-12-07T11:00:00.000Z', {
    status: 'completed',
    completedAt: '2026-12-07T10:30:00.000Z',
  });

  const metrics = computeDayMetrics([skipped, pending, done, otherDay], '2026-12-06');

  assert.equal(metrics.total, 3);
  assert.equal(metrics.eligible, 2);
  assert.equal(metrics.completed, 1);
  assert.equal(metrics.planRate, 1);
  assert.equal(metrics.completionRate, 0.5);
});

test('computeDayMetrics counts on-time completions by completedAt at or before endsAt', () => {
  const onTime = item('On time', '2026-12-06T08:00:00.000Z', '2026-12-06T09:00:00.000Z', {
    status: 'completed',
    completedAt: '2026-12-06T09:00:00.000Z',
  });
  const late = item('Late', '2026-12-06T10:00:00.000Z', '2026-12-06T11:00:00.000Z', {
    status: 'completed',
    completedAt: '2026-12-06T11:00:01.000Z',
  });
  const missingStamp = item('No stamp', '2026-12-06T12:00:00.000Z', '2026-12-06T13:00:00.000Z', {
    status: 'completed',
    completedAt: null,
  });

  const metrics = computeDayMetrics([onTime, late, missingStamp], '2026-12-06');

  assert.equal(metrics.completed, 3);
  assert.equal(metrics.onTimeCompleted, 1);
  assert.equal(metrics.onTimeRate, 1 / 3);
});

test('computeDayMetrics is zero when the day has no eligible or completed items', () => {
  const skipped = item('Skip', '2026-12-06T08:00:00.000Z', '2026-12-06T09:00:00.000Z', {
    status: 'skipped',
  });

  const onlySkipped = computeDayMetrics([skipped], '2026-12-06');
  assert.equal(onlySkipped.total, 1);
  assert.equal(onlySkipped.eligible, 0);
  assert.equal(onlySkipped.planRate, 0);
  assert.equal(onlySkipped.completionRate, 0);
  assert.equal(onlySkipped.onTimeRate, 0);

  const empty = computeDayMetrics([], '2026-12-06');
  assert.equal(empty.total, 0);
  assert.equal(empty.planRate, 0);
  assert.equal(empty.completionRate, 0);
  assert.equal(empty.onTimeRate, 0);
});

test('createDailyReview trims memo and stamps createdAt', () => {
  const done = item('Done', '2026-12-06T10:00:00.000Z', '2026-12-06T11:00:00.000Z', {
    status: 'completed',
    completedAt: '2026-12-06T10:30:00.000Z',
  });
  const nowISO = '2026-12-06T21:00:00.000Z';

  const review = createDailyReview({
    dayISO: '2026-12-06',
    items: [done],
    memo: '  kept the plan  ',
    nowISO,
  });

  assert.equal(review.dayISO, '2026-12-06');
  assert.equal(review.memo, 'kept the plan');
  assert.equal(review.createdAt, nowISO);
  assert.equal(review.metrics.eligible, 1);
  assert.equal(review.metrics.completed, 1);
  assert.equal(review.metrics.planRate, 1);
  assert.equal(review.metrics.onTimeCompleted, 1);
});
