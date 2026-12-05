import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBond, conditionFromRate, reactionFor } from './character.ts';

test('conditionFromRate thresholds', () => {
  assert.equal(conditionFromRate(0), 'sleepy');
  assert.equal(conditionFromRate(0.5), 'ok');
  assert.equal(conditionFromRate(0.7), 'happy');
  assert.equal(conditionFromRate(0.95), 'glow');
});

test('reactionFor returns Korean one-liners', () => {
  assert.match(reactionFor('checkin'), /./);
  assert.match(reactionFor('levelup'), /./);
  assert.equal(reactionFor('review'), '오늘을 잘 돌아봤어요.');
  assert.equal(reactionFor('weekly'), '한 주를 정리했네요. 멋져요!');
  assert.equal(reactionFor('diary'), '성장 일기가 남았어요.');
});

test('applyBond floors at 0', () => {
  assert.equal(applyBond(1, -5), 0);
});
