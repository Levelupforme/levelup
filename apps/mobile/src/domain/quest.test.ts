import assert from 'node:assert/strict';
import test from 'node:test';

import {
  QUEST_CREATE_FEE,
  QUEST_DEFAULT_STAKE,
  QUEST_MAX_DAYS,
  QUEST_MIN_DAYS,
  canCreateQuest,
  canJoinQuest,
  createQuestDraft,
  joinQuest,
  participantSucceeded,
  recordWeekHit,
  requiredSuccessfulWeeks,
  type Quest,
} from './quest.ts';

test('quest fee and duration constants match Phase 5 locks', () => {
  assert.equal(QUEST_CREATE_FEE, 50);
  assert.equal(QUEST_DEFAULT_STAKE, 30);
  assert.equal(QUEST_MIN_DAYS, 7);
  assert.equal(QUEST_MAX_DAYS, 90);
});

test('canCreateQuest requires level 6+ and respects owned caps', () => {
  assert.equal(canCreateQuest(5, 0), false);
  assert.equal(canCreateQuest(6, 0), true);
  assert.equal(canCreateQuest(6, 1), false);
  assert.equal(canCreateQuest(7, 1), true);
  assert.equal(canCreateQuest(7, 2), false);
  assert.equal(canCreateQuest(8, 2), true);
  assert.equal(canCreateQuest(8, 3), false);
  assert.equal(canCreateQuest(10, 3), false);
});

test('canJoinQuest requires level 4+ and respects join caps', () => {
  assert.equal(canJoinQuest(3, 0), false);
  assert.equal(canJoinQuest(4, 0), true);
  assert.equal(canJoinQuest(4, 1), false);
  assert.equal(canJoinQuest(6, 1), false);
  assert.equal(canJoinQuest(7, 1), true);
  assert.equal(canJoinQuest(7, 2), false);
  assert.equal(canJoinQuest(8, 2), true);
  assert.equal(canJoinQuest(9, 3), false);
});

test('requiredSuccessfulWeeks counts Mondays spanned by the range', () => {
  // Mon Dec 1 – Sun Dec 7 → 1 week
  assert.equal(requiredSuccessfulWeeks('2025-12-01', '2025-12-07'), 1);
  // Mon Dec 1 – Sun Dec 14 → 2 weeks
  assert.equal(requiredSuccessfulWeeks('2025-12-01', '2025-12-14'), 2);
  // Wed Dec 3 – Tue Dec 16 → weeks starting Dec 1, Dec 8, Dec 15 → 3
  assert.equal(requiredSuccessfulWeeks('2025-12-03', '2025-12-16'), 3);
});

test('createQuestDraft builds an open checklist quest with owner joined', () => {
  const q = createQuestDraft({
    id: 'q1',
    title: '주 3회 운동',
    kind: 'checklist',
    ownerId: 'u1',
    startDayISO: '2025-12-01',
    endDayISO: '2025-12-14',
    timesPerWeek: 3,
    createdAt: '2025-12-01T00:00:00.000Z',
  });
  assert.equal(q.status, 'open');
  assert.equal(q.createFee, QUEST_CREATE_FEE);
  assert.equal(q.defaultStake, QUEST_DEFAULT_STAKE);
  assert.equal(q.participants.length, 1);
  assert.equal(q.participants[0].userId, 'u1');
  assert.equal(q.participants[0].stake, QUEST_DEFAULT_STAKE);
});

test('joinQuest adds a participant once and activates the quest', () => {
  const base = createQuestDraft({
    id: 'q1',
    title: '운동',
    kind: 'checklist',
    ownerId: 'u1',
    startDayISO: '2025-12-01',
    endDayISO: '2025-12-14',
    timesPerWeek: 2,
    createdAt: '2025-12-01T00:00:00.000Z',
  });
  const joined = joinQuest(base, 'u2', '2025-12-02T00:00:00.000Z', 30);
  assert.ok(joined);
  assert.equal(joined.status, 'active');
  assert.equal(joined.participants.length, 2);
  assert.equal(joinQuest(joined, 'u2', '2025-12-03T00:00:00.000Z')?.participants.length, 2);
});

test('recordWeekHit increments the Monday bucket for that day', () => {
  const base = createQuestDraft({
    id: 'q1',
    title: '운동',
    kind: 'checklist',
    ownerId: 'u1',
    startDayISO: '2025-12-01',
    endDayISO: '2025-12-14',
    timesPerWeek: 2,
    createdAt: '2025-12-01T00:00:00.000Z',
  });
  const once = recordWeekHit(base, 'u1', '2025-12-03');
  assert.equal(once.participants[0].weekHits['2025-12-01'], 1);
  const twice = recordWeekHit(once, 'u1', '2025-12-04');
  assert.equal(twice.participants[0].weekHits['2025-12-01'], 2);
  // same day again still counts (caller dedupes via schedule id if needed)
  const thrice = recordWeekHit(twice, 'u1', '2025-12-04');
  assert.equal(thrice.participants[0].weekHits['2025-12-01'], 3);
});

test('participantSucceeded needs enough weeks at timesPerWeek', () => {
  const q: Quest = {
    ...createQuestDraft({
      id: 'q1',
      title: '운동',
      kind: 'checklist',
      ownerId: 'u1',
      startDayISO: '2025-12-01',
      endDayISO: '2025-12-14',
      timesPerWeek: 2,
      createdAt: '2025-12-01T00:00:00.000Z',
    }),
    participants: [
      {
        userId: 'u1',
        stake: 30,
        joinedAt: '2025-12-01T00:00:00.000Z',
        weekHits: { '2025-12-01': 2, '2025-12-08': 1 },
      },
    ],
  };
  assert.equal(participantSucceeded(q, q.participants[0]), false);
  q.participants[0].weekHits['2025-12-08'] = 2;
  assert.equal(participantSucceeded(q, q.participants[0]), true);
});
