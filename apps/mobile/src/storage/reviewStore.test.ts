import assert from 'node:assert/strict';
import test from 'node:test';
import { pickDiaryDayISO, weekStartMondayISO } from '../domain/growthDiary.ts';
import type { DailyReview } from '../domain/review.ts';
import {
  createEmptyReviewState,
  createMemoryReviewRepository,
  ensureDiaryWeek,
  parseStoredReviewState,
} from './reviewStore.ts';

const metrics = {
  planRate: 1,
  completionRate: 1,
  onTimeRate: 1,
  total: 1,
  eligible: 1,
  completed: 1,
  onTimeCompleted: 1,
};

test('parseStoredReviewState returns empty state for null, corrupt, or non-object JSON', () => {
  for (const raw of [null, '', '{', 'not-json', 'null', '[]', '"seed"']) {
    const state = parseStoredReviewState(raw);
    assert.equal(state.seed, 'seed_default');
    assert.equal(state.diaryWeekStartISO, null);
    assert.equal(state.diaryDayISO, null);
    assert.deepEqual(state.reviews, []);
    assert.deepEqual(state.weeklyChecks, []);
    assert.deepEqual(state.diaries, []);
  }
});

test('parseStoredReviewState keeps valid fields and drops invalid ones', () => {
  const review: DailyReview = {
    dayISO: '2026-12-08',
    metrics,
    memo: 'kept',
    createdAt: '2026-12-08T12:00:00.000Z',
  };
  const raw = JSON.stringify({
    seed: 'device',
    diaryWeekStartISO: '2026-12-07',
    diaryDayISO: '2026-12-09',
    reviews: [review],
    weeklyChecks: [{ weekStartISO: '2026-12-07', weekEndISO: '2026-12-13', avgCompletionRate: 1, daysWithReviews: 1, memo: 'week' }],
    diaries: [{ dayISO: '2026-12-09', body: 'note', lines: 1, pointsSpent: 0, visibility: 'private', createdAt: '2026-12-09T00:00:00.000Z' }],
  });
  const state = parseStoredReviewState(raw);
  assert.equal(state.seed, 'device');
  assert.equal(state.diaryWeekStartISO, '2026-12-07');
  assert.equal(state.diaryDayISO, '2026-12-09');
  assert.deepEqual(state.reviews, [review]);
  assert.equal(state.weeklyChecks.length, 1);
  assert.equal(state.diaries.length, 1);

  const partial = parseStoredReviewState(JSON.stringify({ seed: 3, reviews: 'nope' }));
  assert.equal(partial.seed, 'seed_default');
  assert.deepEqual(partial.reviews, []);
});

test('ensureDiaryWeek picks a diary day once per week and keeps it stable', () => {
  const empty = createEmptyReviewState('device');
  const tuesday = ensureDiaryWeek(empty, '2026-12-08');
  const sunday = ensureDiaryWeek(tuesday, '2026-12-13');
  const weekStart = weekStartMondayISO('2026-12-08');

  assert.equal(weekStart, '2026-12-07');
  assert.equal(tuesday.diaryWeekStartISO, weekStart);
  assert.equal(tuesday.diaryDayISO, pickDiaryDayISO(weekStart, 'device'));
  assert.equal(sunday, tuesday);
  assert.equal(empty.diaryDayISO, null);

  const missingDay = ensureDiaryWeek(
    { ...tuesday, diaryDayISO: null },
    '2026-12-10',
  );
  assert.equal(missingDay.diaryDayISO, pickDiaryDayISO(weekStart, 'device'));

  const nextMonday = ensureDiaryWeek(tuesday, '2026-12-14');
  assert.equal(nextMonday.diaryWeekStartISO, '2026-12-14');
  assert.equal(nextMonday.diaryDayISO, pickDiaryDayISO('2026-12-14', 'device'));
  assert.notEqual(nextMonday.diaryDayISO, tuesday.diaryDayISO);
  assert.deepEqual(nextMonday.reviews, tuesday.reviews);
});

test('memory repository round-trips a cloned review state', async () => {
  const repo = createMemoryReviewRepository();
  const next = createEmptyReviewState('seed_round');
  next.reviews = [
    {
      dayISO: '2026-12-08',
      metrics,
      memo: 'saved',
      createdAt: '2026-12-08T12:00:00.000Z',
    },
  ];

  await repo.save(next);
  next.reviews[0]!.memo = 'mutated-after-save';

  const loaded = await repo.load();
  assert.equal(loaded.seed, 'seed_round');
  assert.equal(loaded.reviews[0]?.memo, 'saved');

  loaded.reviews[0]!.memo = 'mutated-after-load';
  const again = await repo.load();
  assert.equal(again.reviews[0]?.memo, 'saved');
});
