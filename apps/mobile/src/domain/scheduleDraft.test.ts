import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyInterviewAnswer,
  buildConfirmDraft,
  missingInterviewQuestions,
  parseScheduleUtterance,
  slotsToCreateInput,
} from './scheduleDraft.ts';

test('parseScheduleUtterance extracts start time and title', () => {
  const slots = parseScheduleUtterance('11시 민수랑 헬스장에서 운동하기', '2026-12-07');
  assert.equal(slots.startHM, '11:00');
  assert.equal(slots.endHM, null);
  assert.match(slots.title, /운동/);
  assert.equal(slots.people, '민수');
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

test('slotsToCreateInput builds ISO range and keeps theme', () => {
  let slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  slots = applyInterviewAnswer(slots, 'end', '12시');
  const input = slotsToCreateInput(slots);
  assert.equal(input.category, 'body');
  assert.ok(input.startsAt.includes('2026-12-07'));
  assert.ok(input.endsAt > input.startsAt);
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
