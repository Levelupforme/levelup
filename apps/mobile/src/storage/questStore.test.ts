import assert from 'node:assert/strict';
import test from 'node:test';

import { createQuestDraft } from '../domain/quest.ts';
import {
  createEmptyQuestState,
  createMemoryQuestRepository,
  parseStoredQuestState,
} from './questStore.ts';

test('parseStoredQuestState returns empty for null, corrupt, or non-object JSON', () => {
  for (const raw of [null, '', '{', 'not-json', 'null', '[]', '"x"']) {
    assert.deepEqual(parseStoredQuestState(raw), createEmptyQuestState());
  }
});

test('parseStoredQuestState keeps quest arrays', () => {
  const quest = createQuestDraft({
    id: 'q1',
    title: '운동',
    kind: 'checklist',
    ownerId: 'u1',
    startDayISO: '2025-12-01',
    endDayISO: '2025-12-07',
    timesPerWeek: 2,
    createdAt: '2025-12-01T00:00:00.000Z',
  });
  const state = parseStoredQuestState(JSON.stringify({ quests: [quest] }));
  assert.equal(state.quests.length, 1);
  assert.equal(state.quests[0].id, 'q1');
});

test('memory repository round-trips a cloned quest state', async () => {
  const quest = createQuestDraft({
    id: 'q1',
    title: '운동',
    kind: 'checklist',
    ownerId: 'u1',
    startDayISO: '2025-12-01',
    endDayISO: '2025-12-07',
    timesPerWeek: 2,
    createdAt: '2025-12-01T00:00:00.000Z',
  });
  const repo = createMemoryQuestRepository({ quests: [quest] });
  const loaded = await repo.load();
  loaded.quests[0].title = 'mutated';
  const again = await repo.load();
  assert.equal(again.quests[0].title, '운동');
  await repo.save({ quests: [...again.quests, { ...quest, id: 'q2' }] });
  const saved = await repo.load();
  assert.equal(saved.quests.length, 2);
});
