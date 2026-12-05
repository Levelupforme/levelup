import { schedulesForDay, type ScheduleItem } from './schedule.ts';

export const STREAK_THRESHOLD = 0.7;

export function todayProgress(items: ScheduleItem[], dayISO: string) {
  const dayItems = schedulesForDay(items, dayISO);
  const total = dayItems.length;
  const completed = dayItems.filter((i) => i.status === 'completed').length;
  const inProgress = dayItems.filter((i) => i.status === 'in_progress').length;
  const left = total - completed - inProgress;
  const rate = total === 0 ? 0 : completed / total;
  return { total, completed, inProgress, left, rate };
}
