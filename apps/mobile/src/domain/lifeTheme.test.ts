import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyTheme, normalizeTheme, themeLabel } from './lifeTheme.ts';

test('classifyTheme maps common Korean titles', () => {
  assert.equal(classifyTheme('헬스장 운동'), 'body');
  assert.equal(classifyTheme('미팅 노트'), 'mind');
  assert.equal(classifyTheme('오늘 회고'), 'spirit');
  assert.equal(classifyTheme('친구 약속'), 'bond');
  assert.equal(classifyTheme('택배 받기'), 'life');
});

test('normalizeTheme migrates legacy personal/work', () => {
  assert.equal(normalizeTheme('personal'), 'life');
  assert.equal(normalizeTheme('work'), 'mind');
  assert.equal(normalizeTheme('body'), 'body');
  assert.equal(normalizeTheme('nope'), 'life');
});

test('themeLabel returns English labels', () => {
  assert.equal(themeLabel('spirit'), 'Spirit');
});
