import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DIARY_FREE_LINES,
  DIARY_POINTS_PER_EXTRA_LINE,
  DIARY_RATE_THRESHOLD,
  canWriteDiary,
  createDiaryEntry,
  extraLineCost,
  lineCount,
  pickDiaryDayISO,
  weekStartMondayISO,
} from './growthDiary.ts';

test('diary constants match the free-line pricing', () => {
  assert.equal(DIARY_RATE_THRESHOLD, 0.9);
  assert.equal(DIARY_FREE_LINES, 2);
  assert.equal(DIARY_POINTS_PER_EXTRA_LINE, 3);
});

test('weekStartMondayISO is the Monday of the week containing the day', () => {
  assert.equal(weekStartMondayISO('2026-12-06'), '2026-11-30');
  assert.equal(weekStartMondayISO('2026-12-07'), '2026-12-07');
});

test('pickDiaryDayISO is stable and stays inside the seven-day week', () => {
  assert.equal(pickDiaryDayISO('2026-12-07', 'device'), '2026-12-09');
  assert.equal(pickDiaryDayISO('2026-12-07', 'device'), pickDiaryDayISO('2026-12-07', 'device'));
  assert.equal(pickDiaryDayISO('2026-12-07', 'other'), '2026-12-07');
  assert.equal(pickDiaryDayISO('2026-11-30', 'device'), '2026-12-02');
});

test('lineCount counts non-empty trimmed lines', () => {
  assert.equal(lineCount(''), 0);
  assert.equal(lineCount('  \n\n'), 0);
  assert.equal(lineCount('one\r\n\n  two  \n   '), 2);
});

test('extraLineCost charges 3 points per line past the two free lines', () => {
  assert.equal(extraLineCost(0), 0);
  assert.equal(extraLineCost(2), 0);
  assert.equal(extraLineCost(3), 3);
  assert.equal(extraLineCost(5), 9);
});

test('canWriteDiary requires the diary day, the rate threshold, and a free week', () => {
  const open = {
    dayISO: '2026-12-09',
    completionRate: 0.9,
    diaryDayISO: '2026-12-09',
    alreadyWrittenThisWeek: false,
  };
  assert.equal(canWriteDiary(open), true);
  assert.equal(canWriteDiary({ ...open, completionRate: 1 }), true);
  assert.equal(canWriteDiary({ ...open, completionRate: 0.89 }), false);
  assert.equal(canWriteDiary({ ...open, dayISO: '2026-12-08' }), false);
  assert.equal(canWriteDiary({ ...open, alreadyWrittenThisWeek: true }), false);
});

test('createDiaryEntry stores trimmed body, line cost, and timestamp', () => {
  const entry = createDiaryEntry({
    dayISO: '2026-12-09',
    body: 'one\ntwo\nthree\n',
    visibility: 'private',
    nowISO: '2026-12-09T21:00:00.000Z',
  });

  assert.equal(entry.dayISO, '2026-12-09');
  assert.equal(entry.body, 'one\ntwo\nthree');
  assert.equal(entry.lines, 3);
  assert.equal(entry.pointsSpent, 3);
  assert.equal(entry.visibility, 'private');
  assert.equal(entry.createdAt, '2026-12-09T21:00:00.000Z');
});
