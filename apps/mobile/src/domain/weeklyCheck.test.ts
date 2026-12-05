import assert from 'node:assert/strict';
import test from 'node:test';
import type { DailyReview } from './review.ts';
import { isSunday, summarizeWeek, weekRangeContaining, weekStartMondayISO } from './weeklyCheck.ts';

function review(dayISO: string, completionRate: number): DailyReview {
  return {
    dayISO,
    metrics: {
      planRate: 1,
      completionRate,
      onTimeRate: 0,
      total: 1,
      eligible: 1,
      completed: 1,
      onTimeCompleted: 0,
    },
    memo: '',
    createdAt: `${dayISO}T12:00:00.000Z`,
  };
}

test('isSunday is true only on Sunday', () => {
  assert.equal(isSunday('2026-12-06'), true);
  assert.equal(isSunday('2026-12-07'), false);
  assert.equal(isSunday('2026-12-12'), false);
});

test('weekRangeContaining returns the Monday–Sunday week', () => {
  assert.deepEqual(weekRangeContaining('2026-12-06'), {
    start: '2026-11-30',
    end: '2026-12-06',
  });
  assert.deepEqual(weekRangeContaining('2026-12-09'), {
    start: '2026-12-07',
    end: '2026-12-13',
  });
  assert.equal(weekStartMondayISO('2026-12-13'), '2026-12-07');
});

test('summarizeWeek averages reviews inside the week and trims the memo', () => {
  const summary = summarizeWeek(
    [
      review('2026-12-06', 1),
      review('2026-12-07', 0.5),
      review('2026-12-08', 1),
      review('2026-12-14', 0),
    ],
    '2026-12-07',
    '  kept going  ',
  );

  assert.equal(summary.weekStartISO, '2026-12-07');
  assert.equal(summary.weekEndISO, '2026-12-13');
  assert.equal(summary.daysWithReviews, 2);
  assert.equal(summary.avgCompletionRate, 0.75);
  assert.equal(summary.memo, 'kept going');
});

test('summarizeWeek reports zero when the week has no reviews', () => {
  const summary = summarizeWeek([], '2026-12-07', '   ');
  assert.equal(summary.avgCompletionRate, 0);
  assert.equal(summary.daysWithReviews, 0);
  assert.equal(summary.memo, '');
  assert.equal(summary.weekEndISO, '2026-12-13');
});
