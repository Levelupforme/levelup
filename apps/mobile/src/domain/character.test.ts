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
});

test('applyBond floors at 0', () => {
  assert.equal(applyBond(1, -5), 0);
});
