import { themeLabel, LIFE_THEMES } from './lifeTheme.ts';
import { computeDayMetrics } from './review.ts';
import type { ScheduleItem } from './schedule.ts';
import {
  formatMinutes,
  themeMinutesForDay,
  themeMinutesForMonth,
  themeMinutesForWeek,
  topThemes,
  totalMinutes,
  type ThemeMinutes,
} from './themeTime.ts';
import { formatDayISO, parseDayParts, weekStartMondayISO } from './weeklyCheck.ts';

export type StatsPeriod = 'day' | 'week' | 'month';

export type PeriodCompletion = {
  eligible: number;
  completed: number;
  onTimeCompleted: number;
  completionRate: number;
  onTimeRate: number;
};

const MAX_INSIGHTS = 3;

function daysFrom(start: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return formatDayISO(d);
  });
}

/** Elapsed days of the period, up to and including today. */
export function periodDays(period: StatsPeriod, todayISO: string): string[] {
  const { y, m, d, date } = parseDayParts(todayISO);
  if (period === 'day') return [todayISO];
  if (period === 'week') {
    const monday = parseDayParts(weekStartMondayISO(todayISO)).date;
    const elapsed = Math.round((date.getTime() - monday.getTime()) / 86_400_000) + 1;
    return daysFrom(monday, elapsed);
  }
  return daysFrom(new Date(y, m - 1, 1), d);
}

/** Same elapsed span in the previous period (yesterday / last week / last month). */
export function previousPeriodDays(period: StatsPeriod, todayISO: string): string[] {
  const { y, m, d, date } = parseDayParts(todayISO);
  if (period === 'day') {
    const prev = new Date(date);
    prev.setDate(date.getDate() - 1);
    return [formatDayISO(prev)];
  }
  if (period === 'week') {
    const monday = parseDayParts(weekStartMondayISO(todayISO)).date;
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    return daysFrom(prevMonday, periodDays('week', todayISO).length);
  }
  const prevMonthDays = new Date(y, m - 1, 0).getDate();
  return daysFrom(new Date(y, m - 2, 1), Math.min(d, prevMonthDays));
}

export function completionForDays(items: ScheduleItem[], days: string[]): PeriodCompletion {
  let eligible = 0;
  let completed = 0;
  let onTimeCompleted = 0;
  for (const day of days) {
    const metrics = computeDayMetrics(items, day);
    eligible += metrics.eligible;
    completed += metrics.completed;
    onTimeCompleted += metrics.onTimeCompleted;
  }
  return {
    eligible,
    completed,
    onTimeCompleted,
    completionRate: eligible === 0 ? 0 : completed / eligible,
    onTimeRate: completed === 0 ? 0 : onTimeCompleted / completed,
  };
}

export function themeMinutesForPeriod(items: ScheduleItem[], period: StatsPeriod, todayISO: string): ThemeMinutes {
  if (period === 'day') return themeMinutesForDay(items, todayISO);
  if (period === 'week') return themeMinutesForWeek(items, todayISO);
  return themeMinutesForMonth(items, todayISO);
}

const PREVIOUS_LABEL: Record<StatsPeriod, string> = { day: '어제', week: '지난주', month: '지난달' };

export function buildInsights(input: {
  period: StatsPeriod;
  themes: ThemeMinutes;
  completion: PeriodCompletion;
  prevCompletion: PeriodCompletion;
}): string[] {
  const { period, themes, completion, prevCompletion } = input;
  const total = totalMinutes(themes);
  if (total === 0 && completion.eligible === 0) {
    return ['아직 기록된 일정이 없어요. 일정을 넣으면 분석해 드릴게요.'];
  }

  const out: string[] = [];
  const top = topThemes(themes, 1)[0];
  if (top) {
    const label = themeLabel(top.theme);
    out.push(`${label}에 가장 많은 시간을 썼어요 (${formatMinutes(top.minutes)} · ${Math.round(top.share * 100)}%)`);
    if (top.share >= 0.5) out.push(`${label} 비중이 높아요. 다른 테마도 조금씩 챙겨 보세요.`);
  }
  if (total > 0 && period !== 'day') {
    const empty = LIFE_THEMES.filter((t) => themes[t] === 0).map(themeLabel);
    if (empty.length > 0) out.push(`${empty.join(', ')} 시간이 없었어요.`);
  }
  if (completion.eligible >= 3 && completion.completionRate < 0.5) {
    out.push('계획의 절반도 못 지켰어요. 일정 양을 줄여 보세요.');
  }
  if (completion.eligible >= 1 && prevCompletion.eligible >= 1) {
    const diff = Math.round((completion.completionRate - prevCompletion.completionRate) * 100);
    if (Math.abs(diff) >= 10) {
      out.push(`${PREVIOUS_LABEL[period]}보다 이행률이 ${Math.abs(diff)}%p ${diff > 0 ? '올랐어요' : '떨어졌어요'}.`);
    }
  }
  if (completion.completed >= 3 && completion.onTimeRate < 0.6) {
    out.push('끝나는 시간을 넘겨 완료한 일정이 많아요. 시간을 넉넉히 잡아 보세요.');
  }
  return out.slice(0, MAX_INSIGHTS);
}
