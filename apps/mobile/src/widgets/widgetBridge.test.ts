import assert from 'node:assert/strict';
import test from 'node:test';

import { buildWidgetSnapshot } from '../domain/widgetSnapshot.ts';
import { parseWidgetSnapshot, persistWidgetSnapshot, WIDGET_SNAPSHOT_KEY } from './widgetBridge.ts';

test('persistWidgetSnapshot writes JSON under the shared key', async () => {
  const store = new Map<string, string>();
  const snapshot = buildWidgetSnapshot({
    displayName: 'Chris',
    level: 3,
    remaining: 2,
    condition: 'ok',
  });
  await persistWidgetSnapshot(snapshot, {
    setItem: async (key, value) => {
      store.set(key, value);
    },
  });
  assert.equal(store.has(WIDGET_SNAPSHOT_KEY), true);
  assert.deepEqual(parseWidgetSnapshot(store.get(WIDGET_SNAPSHOT_KEY) ?? null)?.headline, snapshot.headline);
});

test('parseWidgetSnapshot returns null for junk', () => {
  assert.equal(parseWidgetSnapshot(null), null);
  assert.equal(parseWidgetSnapshot('{'), null);
  assert.equal(parseWidgetSnapshot('{"level":1}'), null);
});
