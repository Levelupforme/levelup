import type { ScheduleItem } from './schedule';

export const STREAK_THRESHOLD = 0.7;

function dayKeyFromInstant(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayProgress(items: ScheduleItem[], dayISO: string) {
  const dayItems = items.filter((item) => dayKeyFromInstant(item.startsAt) === dayISO);
  const total = dayItems.length;
  const completed = dayItems.filter((i) => i.status === 'completed').length;
  const inProgress = dayItems.filter((i) => i.status === 'in_progress').length;
  const left = total - completed - inProgress;
  const rate = total === 0 ? 0 : completed / total;
  return { total, completed, inProgress, left, rate };
}
