import { schedulesForDay, type ScheduleItem } from './schedule.ts';

export const STREAK_THRESHOLD = 0.7;

export function todayProgress(items: ScheduleItem[], dayISO: string) {
  const dayItems = schedulesForDay(items, dayISO);
  const total = dayItems.length;
  const eligibleItems = dayItems.filter((i) => i.status !== 'skipped');
  const eligible = eligibleItems.length;
  const completed = eligibleItems.filter((i) => i.status === 'completed').length;
  const inProgress = eligibleItems.filter((i) => i.status === 'in_progress').length;
  const left = eligible - completed - inProgress;
  const rate = eligible === 0 ? 0 : completed / eligible;
  return { total, eligible, completed, inProgress, left, rate };
}
