import { schedulesForDay, type ScheduleItem } from './schedule.ts';

export type DayMetrics = {
  planRate: number;
  completionRate: number;
  onTimeRate: number;
  total: number;
  eligible: number;
  completed: number;
  onTimeCompleted: number;
};

export type DailyReview = {
  dayISO: string;
  metrics: DayMetrics;
  memo: string;
  createdAt: string;
};

export function computeDayMetrics(items: ScheduleItem[], dayISO: string): DayMetrics {
  const dayItems = schedulesForDay(items, dayISO);
  const total = dayItems.length;
  const eligibleItems = dayItems.filter((i) => i.status !== 'skipped');
  const eligible = eligibleItems.length;
  const completedItems = eligibleItems.filter((i) => i.status === 'completed');
  const completed = completedItems.length;
  const onTimeCompleted = completedItems.filter((i) => {
    if (!i.completedAt) return false;
    return i.completedAt <= i.endsAt;
  }).length;
  return {
    planRate: eligible >= 1 ? 1 : 0,
    completionRate: eligible === 0 ? 0 : completed / eligible,
    onTimeRate: completed === 0 ? 0 : onTimeCompleted / completed,
    total,
    eligible,
    completed,
    onTimeCompleted,
  };
}

export function createDailyReview(input: {
  dayISO: string;
  items: ScheduleItem[];
  memo: string;
  nowISO: string;
}): DailyReview {
  return {
    dayISO: input.dayISO,
    metrics: computeDayMetrics(input.items, input.dayISO),
    memo: input.memo.trim(),
    createdAt: input.nowISO,
  };
}
