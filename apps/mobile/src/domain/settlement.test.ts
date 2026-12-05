import assert from 'node:assert/strict';
import test from 'node:test';

import { createQuestDraft, type Quest } from './quest.ts';
import { settleQuest } from './settlement.ts';

function baseQuest(participants: Quest['participants']): Quest {
  return {
    ...createQuestDraft({
      id: 'q1',
      title: '운동',
      kind: 'checklist',
      ownerId: 'u1',
      startDayISO: '2025-12-01',
      endDayISO: '2025-12-07',
      timesPerWeek: 1,
      createdAt: '2025-12-01T00:00:00.000Z',
    }),
    participants,
  };
}

test('settleQuest burns the whole pool when nobody succeeds', () => {
  const q = baseQuest([
    { userId: 'u1', stake: 30, joinedAt: 't', weekHits: {}, success: false },
    { userId: 'u2', stake: 30, joinedAt: 't', weekHits: {}, success: false },
  ]);
  const result = settleQuest(q, '2025-12-08T00:00:00.000Z');
  assert.equal(result.burned, 60);
  assert.deepEqual(result.payouts, { u1: 0, u2: 0 });
  assert.equal(result.quest.status, 'settled');
  assert.equal(result.quest.settledAt, '2025-12-08T00:00:00.000Z');
});

test('settleQuest pays the sole winner the full pool', () => {
  const q = baseQuest([
    { userId: 'u1', stake: 30, joinedAt: 't', weekHits: { '2025-12-01': 1 }, success: true },
    { userId: 'u2', stake: 30, joinedAt: 't', weekHits: {}, success: false },
  ]);
  const result = settleQuest(q, '2025-12-08T00:00:00.000Z');
  assert.equal(result.burned, 0);
  assert.deepEqual(result.payouts, { u1: 60, u2: 0 });
});

test('settleQuest splits evenly and burns the remainder', () => {
  const q = baseQuest([
    { userId: 'u1', stake: 30, joinedAt: 't', weekHits: {}, success: true },
    { userId: 'u2', stake: 30, joinedAt: 't', weekHits: {}, success: true },
    { userId: 'u3', stake: 31, joinedAt: 't', weekHits: {}, success: true },
  ]);
  // pool 91 / 3 = 30 each, remainder 1 burned
  const result = settleQuest(q, '2025-12-08T00:00:00.000Z');
  assert.equal(result.burned, 1);
  assert.deepEqual(result.payouts, { u1: 30, u2: 30, u3: 30 });
  assert.deepEqual(result.quest.payouts, result.payouts);
});
