import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyInterviewAnswer,
  buildConfirmDraft,
  missingInterviewQuestions,
  parseScheduleUtterance,
  shouldStartDraftSession,
  slotsToCreateInput,
} from './scheduleDraft.ts';

test('parseScheduleUtterance extracts start time and title', () => {
  const slots = parseScheduleUtterance('11시 민수랑 헬스장에서 운동하기', '2026-12-07');
  assert.equal(slots.startHM, '11:00');
  assert.equal(slots.endHM, null);
  assert.match(slots.title, /운동/);
  assert.equal(slots.title.includes('민수'), false);
  assert.equal('people' in slots, false);
  assert.equal(slots.place, '헬스장');
  assert.equal(slots.theme, 'body');
});

test('missingInterviewQuestions asks for end when only start exists', () => {
  const slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  const qs = missingInterviewQuestions(slots, { sensitiveEnabled: false });
  assert.deepEqual(qs.map((q) => q.id), ['end']);
  assert.match(qs[0].prompt, /언제까지/);
});

test('missingInterviewQuestions skips place personalization when sensitive OFF', () => {
  const slots = parseScheduleUtterance('11시부터 12시까지 운동', '2026-12-07');
  const off = missingInterviewQuestions(slots, { sensitiveEnabled: false });
  assert.ok(!off.some((q) => q.id === 'place'));
  const on = missingInterviewQuestions(
    { ...slots, place: null },
    { sensitiveEnabled: true },
  );
  assert.ok(on.some((q) => q.id === 'place'));
});

test('applyInterviewAnswer fills end time', () => {
  const slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  const next = applyInterviewAnswer(slots, 'end', '12시까지');
  assert.equal(next.endHM, '12:00');
});

test('duration phrases set end from start instead of being read as a clock', () => {
  const inline = parseScheduleUtterance('11시에 3시간 동안 운동', '2026-12-07');
  assert.equal(inline.startHM, '11:00');
  assert.equal(inline.endHM, '14:00');
  assert.equal(inline.title.includes('시간'), false);

  const halfHour = parseScheduleUtterance('9시 30분 동안 독서', '2026-12-07');
  assert.equal(halfHour.startHM, '09:00');
  assert.equal(halfHour.endHM, '09:30');

  const slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  assert.equal(applyInterviewAnswer(slots, 'end', '3시간동안').endHM, '14:00');
  assert.equal(applyInterviewAnswer(slots, 'end', '1시간 30분').endHM, '12:30');
});

test('slotsToCreateInput builds UTC ISO range and keeps theme', () => {
  let slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  slots = applyInterviewAnswer(slots, 'end', '12시');
  const input = slotsToCreateInput(slots);
  assert.equal(input.category, 'body');
  assert.equal(input.startsAt, new Date(2026, 11, 7, 11, 0).toISOString());
  assert.equal(input.endsAt, new Date(2026, 11, 7, 12, 0).toISOString());
  assert.match(input.startsAt, /Z$/);
  assert.ok(input.endsAt > input.startsAt);
  const afternoon = new Date(2026, 11, 7, 14, 0).toISOString();
  assert.ok(input.startsAt.localeCompare(afternoon) < 0);
});

test('slotsToCreateInput wraps overnight end onto the next local day', () => {
  const slots = parseScheduleUtterance('23시부터 1시까지 운동', '2026-12-07');
  const input = slotsToCreateInput(slots);
  assert.equal(input.startsAt, new Date(2026, 11, 7, 23, 0).toISOString());
  assert.equal(input.endsAt, new Date(2026, 11, 8, 1, 0).toISOString());
  assert.ok(input.endsAt > input.startsAt);
});

test('slotsToCreateInput requires startHM', () => {
  const slots = parseScheduleUtterance('운동하기', '2026-12-07');
  assert.equal(slots.startHM, null);
  assert.throws(() => slotsToCreateInput(slots), /시작/);
});

test('parseScheduleUtterance applies 저녁/오후 meridiem before stripping title', () => {
  const evening = parseScheduleUtterance('저녁 7시 운동', '2026-12-07');
  assert.equal(evening.startHM, '19:00');
  assert.match(evening.title, /운동/);
  assert.equal(evening.title.includes('저녁'), false);
  const pm = parseScheduleUtterance('오후 3시 미팅', '2026-12-07');
  assert.equal(pm.startHM, '15:00');
});

test('missingInterviewQuestions asks for start when clock is missing', () => {
  const slots = parseScheduleUtterance('운동하기', '2026-12-07');
  const qs = missingInterviewQuestions(slots, { sensitiveEnabled: false });
  assert.deepEqual(qs.map((q) => q.id), ['start', 'end']);
});

test('shouldStartDraftSession does not start a draft for lookup intents with a clock', () => {
  assert.equal(shouldStartDraftSession('오늘 11시 일정 보여줘', '2026-12-07'), false);
  assert.equal(shouldStartDraftSession('이번 주 11시 일정', '2026-12-07'), false);
  assert.equal(shouldStartDraftSession('빈 시간 11시에 있어?', '2026-12-07'), false);
  assert.equal(shouldStartDraftSession('11시 운동', '2026-12-07'), true);
});

test('buildConfirmDraft travelHint only when sensitive ON and place set', () => {
  const slots = {
    ...parseScheduleUtterance('11시부터 12시 헬스장 운동', '2026-12-07'),
    place: '헬스장',
  };
  const off = buildConfirmDraft(slots, { sensitiveEnabled: false, homeLabel: '집' });
  assert.equal(off.travelHint, null);
  const on = buildConfirmDraft(slots, { sensitiveEnabled: true, homeLabel: '집' });
  assert.ok(on.travelHint && /집/.test(on.travelHint));
});
