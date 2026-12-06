import assert from 'node:assert/strict';
import test from 'node:test';

import { buildWidgetSnapshot } from './widgetSnapshot.ts';

test('buildWidgetSnapshot formats remaining headline', () => {
  const snap = buildWidgetSnapshot({
    displayName: 'Chris',
    level: 3,
    remaining: 2,
    condition: 'happy',
  });
  assert.equal(snap.headline, 'Chris · 남은 일정 2개');
  assert.equal(snap.emoji, '😊');
  assert.equal(snap.conditionText, '신남');
});

test('buildWidgetSnapshot treats empty name as 친구 and zero remaining as done', () => {
  const snap = buildWidgetSnapshot({
    displayName: '  ',
    level: 1,
    remaining: 0,
    condition: 'glow',
  });
  assert.equal(snap.displayName, '친구');
  assert.match(snap.headline, /완료/);
});
