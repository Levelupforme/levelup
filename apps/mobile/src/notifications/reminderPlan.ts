import type { ScheduleItem } from '../domain/schedule';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const LEAD_MS = 15 * 60 * 1000;

export type ReminderDraft = {
  title: string;
  body: string;
  triggerAt: Date;
};

export function upcomingReminderDrafts(items: ScheduleItem[], now = new Date()): ReminderDraft[] {
  const horizon = new Date(now.getTime() + WEEK_MS);
  const drafts: ReminderDraft[] = [];
  for (const item of items) {
    if (item.status === 'completed' || item.status === 'skipped') continue;
    const start = new Date(item.startsAt);
    const triggerAt = new Date(start.getTime() - LEAD_MS);
    if (triggerAt <= now || start > horizon) continue;
    drafts.push({
      title: '일정 알림',
      body: `${item.title} · 15분 후 시작`,
      triggerAt,
    });
  }
  return drafts.sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime());
}

/** Earliest upcoming reminder, or null if none within the week horizon. */
export function nextReminderDraft(items: ScheduleItem[], now = new Date()): ReminderDraft | null {
  return upcomingReminderDrafts(items, now)[0] ?? null;
}

export function formatReminderClock(triggerAt: Date): string {
  const h = triggerAt.getHours();
  const m = String(triggerAt.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}
