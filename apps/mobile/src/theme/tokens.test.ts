import assert from 'node:assert/strict';
import test from 'node:test';
import { colors } from './tokens.ts';

test('soft palette exposes required status colors', () => {
  assert.equal(typeof colors.background, 'string');
  assert.equal(typeof colors.card, 'string');
  assert.equal(typeof colors.accentBlue, 'string');
  assert.equal(typeof colors.lavender, 'string');
  assert.equal(typeof colors.peach, 'string');
  assert.equal(typeof colors.completed, 'string');
  assert.equal(typeof colors.inProgress, 'string');
  assert.equal(typeof colors.remaining, 'string');
});
