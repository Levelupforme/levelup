import type { DailyReview } from './review.ts';

export function parseDayParts(dayISO: string) {
  const [y, m, d] = dayISO.split('-').map(Number);
  return { y, m, d, date: new Date(y, m - 1, d) };
}

export function formatDayISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSunday(dayISO: string): boolean {
  return parseDayParts(dayISO).date.getDay() === 0;
}

export function weekStartMondayISO(dayISO: string): string {
  const { date } = parseDayParts(dayISO);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(date);
  mon.setDate(date.getDate() + diff);
  return formatDayISO(mon);
}

export function weekRangeContaining(dayISO: string): { start: string; end: string } {
  const start = weekStartMondayISO(dayISO);
  const { date } = parseDayParts(start);
  const sun = new Date(date);
  sun.setDate(date.getDate() + 6);
  return { start, end: formatDayISO(sun) };
}

export type WeeklySummary = {
  weekStartISO: string;
  weekEndISO: string;
  avgCompletionRate: number;
  daysWithReviews: number;
  memo: string;
};

export function summarizeWeek(reviews: DailyReview[], weekStartISO: string, memo: string): WeeklySummary {
  const { end } = weekRangeContaining(weekStartISO);
  const inWeek = reviews.filter((r) => r.dayISO >= weekStartISO && r.dayISO <= end);
  const avg =
    inWeek.length === 0
      ? 0
      : inWeek.reduce((s, r) => s + r.metrics.completionRate, 0) / inWeek.length;
  return {
    weekStartISO,
    weekEndISO: end,
    avgCompletionRate: avg,
    daysWithReviews: inWeek.length,
    memo: memo.trim(),
  };
}
