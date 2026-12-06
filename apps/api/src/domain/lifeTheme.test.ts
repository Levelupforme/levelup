import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyTheme, normalizeTheme } from './lifeTheme.ts';

test('classifyTheme maps keywords and defaults to life', () => {
  assert.equal(classifyTheme('헬스장'), 'body');
  assert.equal(classifyTheme('팀 회의'), 'mind');
  assert.equal(classifyTheme('명상'), 'spirit');
  assert.equal(classifyTheme('친구 점심'), 'bond');
  assert.equal(classifyTheme('장보기'), 'life');
});

test('normalizeTheme migrates legacy personal/work', () => {
  assert.equal(normalizeTheme('personal'), 'life');
  assert.equal(normalizeTheme('work'), 'mind');
  assert.equal(normalizeTheme('body'), 'body');
  assert.equal(normalizeTheme('nope'), 'life');
});
