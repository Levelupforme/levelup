import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem, type ScheduleItem } from './schedule.ts';
import {
  buildInsights,
  completionForDays,
  periodDays,
  previousPeriodDays,
  type PeriodCompletion,
} from './planStats.ts';
import { emptyThemeMinutes } from './themeTime.ts';

function at(day: number, hour: number, month = 12): string {
  return new Date(2026, month - 1, day, hour).toISOString();
}

function item(day: number, patch: Partial<ScheduleItem> = {}): ScheduleItem {
  return {
    ...createScheduleItem({
      title: 'x',
      kind: 'event',
      category: 'life',
      startsAt: at(day, 9),
      endsAt: at(day, 10),
    }),
    ...patch,
  };
}

function completion(patch: Partial<PeriodCompletion> = {}): PeriodCompletion {
  return { eligible: 0, completed: 0, onTimeCompleted: 0, completionRate: 0, onTimeRate: 0, ...patch };
}

test('periodDays covers today, Monday..today, and 1st..today', () => {
  assert.deepEqual(periodDays('day', '2026-12-09'), ['2026-12-09']);
  assert.deepEqual(periodDays('week', '2026-12-09'), ['2026-12-07', '2026-12-08', '2026-12-09']);
  assert.deepEqual(periodDays('month', '2026-12-03'), ['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('previousPeriodDays mirrors the elapsed span of the previous period', () => {
  assert.deepEqual(previousPeriodDays('day', '2026-12-01'), ['2026-11-30']);
  assert.deepEqual(previousPeriodDays('week', '2026-12-09'), ['2026-11-30', '2026-12-01', '2026-12-02']);
  assert.deepEqual(previousPeriodDays('month', '2026-03-31'), [
    ...Array.from({ length: 28 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`),
  ]);
});

test('completionForDays sums days, skips skipped items, ignores days outside range', () => {
  const items = [
    item(7, { status: 'completed', completedAt: at(7, 9) }),
    item(8, { status: 'completed', completedAt: at(8, 11) }),
    item(8),
    item(8, { status: 'skipped' }),
    item(10, { status: 'completed', completedAt: at(10, 9) }),
  ];
  const result = completionForDays(items, ['2026-12-07', '2026-12-08', '2026-12-09']);
  assert.equal(result.eligible, 3);
  assert.equal(result.completed, 2);
  assert.equal(result.onTimeCompleted, 1);
  assert.equal(result.completionRate, 2 / 3);
  assert.equal(result.onTimeRate, 0.5);
});

test('buildInsights returns only the empty message when nothing is recorded', () => {
  const out = buildInsights({
    period: 'week',
    themes: emptyThemeMinutes(),
    completion: completion(),
    prevCompletion: completion(),
  });
  assert.equal(out.length, 1);
  assert.match(out[0], /아직 기록된 일정이 없어요/);
});

test('buildInsights names the top theme and flags skew', () => {
  const themes = { ...emptyThemeMinutes(), mind: 120, body: 60 };
  const out = buildInsights({ period: 'day', themes, completion: completion(), prevCompletion: completion() });
  assert.match(out[0], /Mind에 가장 많은 시간을 썼어요 \(2시간 · 67%\)/);
  assert.match(out[1], /Mind 비중이 높아요/);
});

test('buildInsights lists empty themes only for week/month', () => {
  const themes = { body: 60, mind: 60, spirit: 0, bond: 60, life: 60 };
  const week = buildInsights({ period: 'week', themes, completion: completion(), prevCompletion: completion() });
  assert.ok(week.some((s) => /Spirit 시간이 없었어요/.test(s)));
  const day = buildInsights({ period: 'day', themes, completion: completion(), prevCompletion: completion() });
  assert.ok(!day.some((s) => /시간이 없었어요/.test(s)));
});

test('buildInsights flags low completion, change vs previous, and low on-time rate', () => {
  const themes = { body: 60, mind: 60, spirit: 60, bond: 60, life: 60 };
  const low = buildInsights({
    period: 'week',
    themes,
    completion: completion({ eligible: 4, completed: 1, completionRate: 0.25 }),
    prevCompletion: completion({ eligible: 4, completed: 3, completionRate: 0.75 }),
  });
  assert.ok(low.some((s) => /절반도 못 지켰어요/.test(s)));
  assert.ok(low.some((s) => /지난주보다 이행률이 50%p 떨어졌어요/.test(s)));

  const late = buildInsights({
    period: 'month',
    themes: emptyThemeMinutes(),
    completion: completion({ eligible: 4, completed: 4, onTimeCompleted: 1, completionRate: 1, onTimeRate: 0.25 }),
    prevCompletion: completion({ eligible: 2, completed: 1, completionRate: 0.5 }),
  });
  assert.ok(late.some((s) => /지난달보다 이행률이 50%p 올랐어요/.test(s)));
  assert.ok(late.some((s) => /끝나는 시간을 넘겨/.test(s)));
});

test('buildInsights caps at three', () => {
  const out = buildInsights({
    period: 'week',
    themes: { ...emptyThemeMinutes(), mind: 300 },
    completion: completion({ eligible: 4, completed: 3, onTimeCompleted: 0, completionRate: 0.75, onTimeRate: 0 }),
    prevCompletion: completion({ eligible: 4, completed: 1, completionRate: 0.25 }),
  });
  assert.equal(out.length, 3);
});
