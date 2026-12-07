import assert from 'node:assert/strict';
import test from 'node:test';

import { createScheduleItem } from './schedule.ts';
import { findConflicts, overlappingIds, summarizeConflicts } from './scheduleConflict.ts';

function at(day: string, hour: number, minute = 0): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
}

test('findConflicts detects overlapping windows', () => {
  const day = '2026-12-07';
  const items = [
    createScheduleItem({
      title: 'Gym',
      kind: 'event',
      startsAt: at(day, 7),
      endsAt: at(day, 8),
    }),
  ];
  const hit = findConflicts(items, { startsAt: at(day, 7, 30), endsAt: at(day, 8, 30) });
  assert.equal(hit.length, 1);
  assert.equal(hit[0].title, 'Gym');

  const miss = findConflicts(items, { startsAt: at(day, 9), endsAt: at(day, 10) });
  assert.equal(miss.length, 0);
});

test('findConflicts ignores skipped and ignoreId', () => {
  const day = '2026-12-07';
  const gym = createScheduleItem({
    title: 'Gym',
    kind: 'event',
    startsAt: at(day, 7),
    endsAt: at(day, 8),
  });
  const skipped = { ...gym, id: 'skip', status: 'skipped' as const, title: 'Old' };
  assert.equal(
    findConflicts([gym, skipped], { startsAt: at(day, 7, 15), endsAt: at(day, 7, 45) }, { ignoreId: gym.id }).length,
    0,
  );
});

test('summarizeConflicts Korean copy', () => {
  assert.equal(summarizeConflicts([]), '');
  assert.match(summarizeConflicts([{ id: '1', title: 'Gym', startsAt: 'a', endsAt: 'b' }]), /Gym/);
  assert.match(
    summarizeConflicts([
      { id: '1', title: 'A', startsAt: 'a', endsAt: 'b' },
      { id: '2', title: 'B', startsAt: 'a', endsAt: 'b' },
    ]),
    /2개/,
  );
});

test('overlappingIds marks every item that overlaps another, ignoring skipped', () => {
  const day = '2026-12-07';
  const gym = createScheduleItem({ title: 'Gym', kind: 'event', startsAt: at(day, 10), endsAt: at(day, 12) });
  const meet = createScheduleItem({ title: 'Meet', kind: 'event', startsAt: at(day, 11), endsAt: at(day, 12) });
  const lunch = createScheduleItem({ title: 'Lunch', kind: 'event', startsAt: at(day, 12), endsAt: at(day, 13) });
  const skipped = {
    ...createScheduleItem({ title: 'Skip', kind: 'event', startsAt: at(day, 12, 30), endsAt: at(day, 13) }),
    status: 'skipped' as const,
  };
  const ids = overlappingIds([gym, meet, lunch, skipped]);
  assert.deepEqual([...ids].sort(), [gym.id, meet.id].sort());
});
