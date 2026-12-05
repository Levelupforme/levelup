import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem, schedulesForDay, toggleComplete } from './schedule.ts';

test('createScheduleItem assigns id and pending status', () => {
  const item = createScheduleItem({
    title: 'Gym',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T07:30:00.000Z',
    endsAt: '2026-12-06T08:30:00.000Z',
  });
  assert.ok(item.id.length > 0);
  assert.equal(item.status, 'pending');
  assert.equal(item.title, 'Gym');
});

test('schedulesForDay filters by local calendar day of startsAt', () => {
  const a = createScheduleItem({
    title: 'A',
    kind: 'event',
    category: 'work',
    startsAt: '2026-12-06T01:00:00.000Z',
    endsAt: '2026-12-06T02:00:00.000Z',
  });
  const b = createScheduleItem({
    title: 'B',
    kind: 'task',
    category: 'personal',
    startsAt: '2026-12-07T01:00:00.000Z',
    endsAt: '2026-12-07T02:00:00.000Z',
  });
  const day = schedulesForDay([a, b], '2026-12-06');
  assert.equal(day.length, 1);
  assert.equal(day[0]?.title, 'A');
});

test('toggleComplete flips pending to completed', () => {
  const item = createScheduleItem({
    title: 'Notes',
    kind: 'task',
    category: 'work',
    startsAt: '2026-12-06T10:00:00.000Z',
    endsAt: '2026-12-06T10:30:00.000Z',
  });
  const done = toggleComplete(item);
  assert.equal(done.status, 'completed');
  assert.equal(toggleComplete(done).status, 'pending');
});

test('toggleComplete sets completedAt and clears it on undo', () => {
  const item = createScheduleItem({
    title: 'Notes',
    kind: 'task',
    category: 'work',
    startsAt: '2026-12-06T10:00:00.000Z',
    endsAt: '2026-12-06T10:30:00.000Z',
  });
  assert.equal(item.completedAt, null);
  const at = '2026-12-06T12:00:00.000Z';
  const done = toggleComplete(item, at);
  assert.equal(done.status, 'completed');
  assert.equal(done.completedAt, at);
  const undone = toggleComplete(done, '2026-12-06T13:00:00.000Z');
  assert.equal(undone.status, 'pending');
  assert.equal(undone.completedAt, null);
});
