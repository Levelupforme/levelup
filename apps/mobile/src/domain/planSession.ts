import { classifyTheme } from './lifeTheme.ts';
import type { CreateScheduleInput, ScheduleKind } from './schedule.ts';
import { formatDayISO, parseDayParts, weekRangeContaining } from './weeklyCheck.ts';
import { isUnlocked } from './xp.ts';

export type PlanDraft = {
  dayISO: string;
  title: string;
  start: string;
  end: string;
  kind?: ScheduleKind;
};

export function canOpenWeeklyPlan(level: number): boolean {
  return isUnlocked(level, 'weekly_plan');
}

export function canOpenMonthPlan(level: number): boolean {
  return isUnlocked(level, 'month_year_plan');
}

/** Next Mon–Sun after the week that contains `dayISO`. */
export function nextWeekRangeFrom(dayISO: string): { start: string; end: string } {
  const { end } = weekRangeContaining(dayISO);
  const { date } = parseDayParts(end);
  const nextMon = new Date(date);
  nextMon.setDate(date.getDate() + 1);
  return weekRangeContaining(formatDayISO(nextMon));
}

export function daysInInclusiveRange(startISO: string, endISO: string): string[] {
  const start = parseDayParts(startISO).date;
  const end = parseDayParts(endISO).date;
  const out: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    out.push(formatDayISO(d));
  }
  return out;
}

export function monthRangeContaining(dayISO: string): { start: string; end: string; year: number; month: number } {
  const { y, m } = parseDayParts(dayISO);
  const start = formatDayISO(new Date(y, m - 1, 1));
  const end = formatDayISO(new Date(y, m, 0));
  return { start, end, year: y, month: m };
}

export function yearRangeContaining(dayISO: string): { start: string; end: string; year: number } {
  const { y } = parseDayParts(dayISO);
  return {
    start: formatDayISO(new Date(y, 0, 1)),
    end: formatDayISO(new Date(y, 11, 31)),
    year: y,
  };
}

/** Handy month milestone dates: 1st, 15th, last day (deduped). */
export function suggestedMonthDays(dayISO: string): string[] {
  const { start, end, year, month } = monthRangeContaining(dayISO);
  const mid = formatDayISO(new Date(year, month - 1, 15));
  return [...new Set([start, mid, end])];
}

function minutesFromTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isoAt(dayISO: string, hhmm: string): string | null {
  const mins = minutesFromTime(hhmm);
  if (mins === null) return null;
  const { y, m, d } = parseDayParts(dayISO);
  const hour = Math.floor(mins / 60);
  const minute = mins % 60;
  return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
}

export function validatePlanDraft(draft: PlanDraft): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dayISO)) return '날짜 형식이 올바르지 않아요.';
  if (!draft.title.trim()) return '제목을 입력해 주세요.';
  const start = minutesFromTime(draft.start);
  const end = minutesFromTime(draft.end);
  if (start === null || end === null) return '시간은 09:00 형식으로 입력해 주세요.';
  if (end <= start) return '종료 시간은 시작 시간보다 늦어야 해요.';
  return null;
}

export function draftsToCreateInputs(drafts: PlanDraft[]): { ok: true; inputs: CreateScheduleInput[] } | { ok: false; error: string } {
  const inputs: CreateScheduleInput[] = [];
  for (const draft of drafts) {
    const err = validatePlanDraft(draft);
    if (err) return { ok: false, error: err };
    const title = draft.title.trim();
    const startsAt = isoAt(draft.dayISO, draft.start);
    const endsAt = isoAt(draft.dayISO, draft.end);
    if (!startsAt || !endsAt) return { ok: false, error: '시간 변환에 실패했어요.' };
    inputs.push({
      title,
      kind: draft.kind ?? 'event',
      category: classifyTheme(title),
      startsAt,
      endsAt,
    });
  }
  return { ok: true, inputs };
}

export function emptyDraft(dayISO: string): PlanDraft {
  return { dayISO, title: '', start: '09:00', end: '10:00', kind: 'event' };
}
