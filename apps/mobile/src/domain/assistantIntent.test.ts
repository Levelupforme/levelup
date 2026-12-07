import assert from 'node:assert/strict';
import test from 'node:test';

import { parseAssistantIntent } from './assistantIntent.ts';

test('detects today schedule intent', () => {
  assert.equal(parseAssistantIntent('오늘 일정 뭐야?').type, 'today');
  assert.equal(parseAssistantIntent('today schedule').type, 'today');
});

test('detects week intent', () => {
  assert.equal(parseAssistantIntent('이번 주 일정 보여줘').type, 'week');
  assert.equal(parseAssistantIntent('week plan').type, 'week');
});

test('detects review summary intent', () => {
  assert.equal(parseAssistantIntent('회고 요약해줘').type, 'review_summary');
  assert.equal(parseAssistantIntent('weekly review summary').type, 'review_summary');
});

test('detects suggest slot intent', () => {
  assert.equal(parseAssistantIntent('빈 시간 찾아줘').type, 'suggest_slot');
  assert.equal(parseAssistantIntent('저녁에 운동 넣을 시간 있어?').type, 'suggest_slot');
});

test('detects add event with title and hour', () => {
  const intent = parseAssistantIntent('저녁 7시에 운동 넣어줘');
  assert.equal(intent.type, 'add_event');
  if (intent.type !== 'add_event') throw new Error('expected add_event');
  assert.equal(intent.hour, 19);
  assert.match(intent.title, /운동/);
});

test('does not read "N시간" as a clock hour', () => {
  const intent = parseAssistantIntent('3시간 동안 운동 넣어줘');
  assert.notEqual(intent.type, 'add_event');
});

test('detects theme week/month intents', () => {
  assert.equal(parseAssistantIntent('이번 주 테마 어때?').type, 'theme_week');
  assert.equal(parseAssistantIntent('이번 달 시간 분배').type, 'theme_month');
  assert.equal(parseAssistantIntent('어디에 시간 많이 썼어').type, 'theme_week');
});

test('detects plan session intents', () => {
  assert.equal(parseAssistantIntent('주간 계획 열어줘').type, 'plan_week');
  assert.equal(parseAssistantIntent('다음 주 계획 짜자').type, 'plan_week');
  assert.equal(parseAssistantIntent('월간 계획').type, 'plan_month');
  assert.equal(parseAssistantIntent('연간 계획 세션').type, 'plan_month');
});

test('falls back to help/unknown', () => {
  assert.equal(parseAssistantIntent('도움말').type, 'help');
  assert.equal(parseAssistantIntent('asdf qwer').type, 'unknown');
});
