import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem } from '../domain/schedule.ts';
import { createMemoryScheduleRepository } from './scheduleStore.ts';

test('memory repository round-trips items', async () => {
  const repo = createMemoryScheduleRepository();
  const item = createScheduleItem({
    title: 'Lunch',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T12:00:00.000Z',
    endsAt: '2026-12-06T13:00:00.000Z',
  });

  await repo.save([item]);
  const loaded = await repo.load();

  assert.equal(loaded.length, 1);
  assert.equal(loaded[0]?.title, 'Lunch');
});
