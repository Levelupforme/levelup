import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canOpenMonthPlan,
  canOpenWeeklyPlan,
  daysInInclusiveRange,
  draftsToCreateInputs,
  emptyDraft,
  monthRangeContaining,
  nextWeekRangeFrom,
  validatePlanDraft,
  suggestedMonthDays,
  yearRangeContaining,
} from './planSession.ts';

test('unlock gates match Lv3 / Lv5', () => {
  assert.equal(canOpenWeeklyPlan(2), false);
  assert.equal(canOpenWeeklyPlan(3), true);
  assert.equal(canOpenMonthPlan(4), false);
  assert.equal(canOpenMonthPlan(5), true);
});

test('nextWeekRangeFrom returns the following Mon–Sun', () => {
  // 2026-12-06 is Sunday → next week Mon 12-07 … Sun 12-13
  assert.deepEqual(nextWeekRangeFrom('2026-12-06'), { start: '2026-12-07', end: '2026-12-13' });
  // Wednesday in that week → still next after its containing week
  assert.deepEqual(nextWeekRangeFrom('2026-12-09'), { start: '2026-12-14', end: '2026-12-20' });
});

test('daysInInclusiveRange lists each day', () => {
  assert.deepEqual(daysInInclusiveRange('2026-12-07', '2026-12-09'), [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
  ]);
});

test('month and year ranges', () => {
  assert.deepEqual(monthRangeContaining('2026-12-06'), {
    start: '2026-12-01',
    end: '2026-12-31',
    year: 2026,
    month: 12,
  });
  assert.deepEqual(yearRangeContaining('2026-12-06'), {
    start: '2026-01-01',
    end: '2026-12-31',
    year: 2026,
  });
});

test('suggestedMonthDays returns 1st, 15th, last', () => {
  assert.deepEqual(suggestedMonthDays('2026-12-06'), ['2026-12-01', '2026-12-15', '2026-12-31']);
  assert.deepEqual(suggestedMonthDays('2026-02-10'), ['2026-02-01', '2026-02-15', '2026-02-28']);
});

test('validatePlanDraft rejects bad times and empty title', () => {
  assert.match(validatePlanDraft(emptyDraft('2026-12-07')) ?? '', /제목/);
  assert.match(
    validatePlanDraft({ dayISO: '2026-12-07', title: 'Gym', start: '10:00', end: '09:00' }) ?? '',
    /종료/,
  );
});

test('draftsToCreateInputs builds schedule inputs with theme', () => {
  const result = draftsToCreateInputs([
    { dayISO: '2026-12-07', title: '헬스', start: '07:00', end: '08:00' },
  ]);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.inputs.length, 1);
  assert.equal(result.inputs[0].title, '헬스');
  assert.equal(result.inputs[0].category, 'body');
  assert.ok(result.inputs[0].startsAt < result.inputs[0].endsAt);
});
