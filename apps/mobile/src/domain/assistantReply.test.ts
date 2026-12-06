import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAssistantReply, findEveningSlots } from './assistantReply.ts';
import { createScheduleItem } from './schedule.ts';

function at(dayISO: string, hour: number): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0).toISOString();
}

test('findEveningSlots skips busy hours', () => {
  const day = '2025-12-06';
  const items = [
    createScheduleItem({
      title: 'Dinner',
      kind: 'event',
      category: 'life',
      startsAt: at(day, 19),
      endsAt: at(day, 20),
    }),
  ];
  const slots = findEveningSlots(items, day);
  assert.deepEqual(
    slots.map((s) => s.hour),
    [18, 20],
  );
});

test('buildAssistantReply lists today items', () => {
  const day = '2025-12-06';
  const items = [
    createScheduleItem({
      title: 'Gym',
      kind: 'event',
      category: 'life',
      startsAt: at(day, 7),
      endsAt: at(day, 8),
    }),
  ];
  const reply = buildAssistantReply({ type: 'today' }, { dayISO: day, items, reviews: [] });
  assert.match(reply.text, /Gym/);
});

test('buildAssistantReply add_event includes confirm proposal', () => {
  const day = '2025-12-06';
  const reply = buildAssistantReply(
    { type: 'add_event', title: '운동', hour: 19, minute: 0 },
    { dayISO: day, items: [], reviews: [] },
  );
  assert.ok(reply.proposal);
  assert.equal(reply.proposal?.title, '운동');
  assert.match(reply.text, /확인할까요|넣을까요/);
});

test('buildAssistantReply add_event warns on conflicts', () => {
  const day = '2025-12-06';
  const items = [
    createScheduleItem({
      title: 'Dinner',
      kind: 'event',
      category: 'bond',
      startsAt: at(day, 19),
      endsAt: at(day, 20),
    }),
  ];
  const reply = buildAssistantReply(
    { type: 'add_event', title: '운동', hour: 19, minute: 0 },
    { dayISO: day, items, reviews: [] },
  );
  assert.match(reply.text, /겹쳐|주의/);
});

test('buildAssistantReply plan intents include navigate targets', () => {
  const day = '2025-12-06';
  const week = buildAssistantReply({ type: 'plan_week' }, { dayISO: day, items: [], reviews: [] });
  assert.equal(week.navigate, '/plan/week');
  const month = buildAssistantReply({ type: 'plan_month' }, { dayISO: day, items: [], reviews: [] });
  assert.equal(month.navigate, '/plan/month');
});
