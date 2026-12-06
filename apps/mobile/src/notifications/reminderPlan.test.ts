import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem, type ScheduleItem, type ScheduleStatus } from '../domain/schedule.ts';
import { formatReminderClock, nextReminderDraft, upcomingReminderDrafts } from './reminderPlan.ts';

const NOW = new Date('2026-12-06T00:00:00.000Z');

function item(
  title: string,
  startsAt: string,
  status: ScheduleStatus = 'pending',
): ScheduleItem {
  return {
    ...createScheduleItem({
      title,
      kind: 'event',
      category: 'life',
      startsAt,
      endsAt: startsAt,
    }),
    status,
  };
}

test('schedules a reminder 15 minutes before a pending start inside 7 days', () => {
  const drafts = upcomingReminderDrafts(
    [item('Gym', '2026-12-06T02:00:00.000Z')],
    NOW,
  );
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0]?.title, '일정 알림');
  assert.equal(drafts[0]?.body, 'Gym · 15분 후 시작');
  assert.equal(drafts[0]?.triggerAt.toISOString(), '2026-12-06T01:45:00.000Z');
});

test('skips completed and skipped items', () => {
  const drafts = upcomingReminderDrafts(
    [
      item('Done', '2026-12-06T02:00:00.000Z', 'completed'),
      item('Skip', '2026-12-06T03:00:00.000Z', 'skipped'),
    ],
    NOW,
  );
  assert.equal(drafts.length, 0);
});

test('keeps in-progress, partial, and missed items', () => {
  const drafts = upcomingReminderDrafts(
    [
      item('Now', '2026-12-06T02:00:00.000Z', 'in_progress'),
      item('Half', '2026-12-06T03:00:00.000Z', 'partial'),
      item('Miss', '2026-12-06T04:00:00.000Z', 'missed'),
    ],
    NOW,
  );
  assert.deepEqual(
    drafts.map((draft) => draft.body),
    ['Now · 15분 후 시작', 'Half · 15분 후 시작', 'Miss · 15분 후 시작'],
  );
});

test('skips reminders that would already have fired and starts past the 7 day horizon', () => {
  const horizon = new Date(NOW.getTime() + 7 * 24 * 60 * 60 * 1000);
  const drafts = upcomingReminderDrafts(
    [
      item('Soon', new Date(NOW.getTime() + 10 * 60 * 1000).toISOString()),
      item('Edge', horizon.toISOString()),
      item('Late', new Date(horizon.getTime() + 1).toISOString()),
      item('Exact trigger', new Date(NOW.getTime() + 15 * 60 * 1000).toISOString()),
    ],
    NOW,
  );
  assert.deepEqual(
    drafts.map((draft) => draft.body),
    ['Edge · 15분 후 시작'],
  );
});

test('nextReminderDraft returns the earliest upcoming reminder', () => {
  const next = nextReminderDraft(
    [
      item('Later', '2026-12-06T04:00:00.000Z'),
      item('Sooner', '2026-12-06T02:00:00.000Z'),
    ],
    NOW,
  );
  assert.equal(next?.body, 'Sooner · 15분 후 시작');
  assert.equal(nextReminderDraft([], NOW), null);
});

test('formatReminderClock renders H:MM in local time', () => {
  assert.equal(formatReminderClock(new Date(2026, 11, 6, 10, 45, 0, 0)), '10:45');
});
