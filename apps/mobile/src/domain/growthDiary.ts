import { formatDayISO, parseDayParts, weekStartMondayISO } from './weeklyCheck.ts';

export { weekStartMondayISO };

export const DIARY_RATE_THRESHOLD = 0.9;
export const DIARY_FREE_LINES = 2;
export const DIARY_POINTS_PER_EXTRA_LINE = 3;

export function pickDiaryDayISO(weekStartISO: string, seed: string): string {
  const key = `${weekStartISO}:${seed}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const offset = h % 7;
  const { date } = parseDayParts(weekStartISO);
  const d = new Date(date);
  d.setDate(date.getDate() + offset);
  return formatDayISO(d);
}

export function lineCount(text: string): number {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean).length;
}

export function extraLineCost(lines: number): number {
  return Math.max(0, lines - DIARY_FREE_LINES) * DIARY_POINTS_PER_EXTRA_LINE;
}

export function canWriteDiary(args: {
  dayISO: string;
  completionRate: number;
  diaryDayISO: string;
  alreadyWrittenThisWeek: boolean;
}): boolean {
  if (args.alreadyWrittenThisWeek) return false;
  if (args.dayISO !== args.diaryDayISO) return false;
  return args.completionRate >= DIARY_RATE_THRESHOLD;
}

export type GrowthDiaryEntry = {
  dayISO: string;
  body: string;
  lines: number;
  pointsSpent: number;
  visibility: 'private' | 'public';
  createdAt: string;
};

export function createDiaryEntry(input: {
  dayISO: string;
  body: string;
  visibility: 'private' | 'public';
  nowISO: string;
}): GrowthDiaryEntry {
  const lines = lineCount(input.body);
  return {
    dayISO: input.dayISO,
    body: input.body.trimEnd(),
    lines,
    pointsSpent: extraLineCost(lines),
    visibility: input.visibility,
    createdAt: input.nowISO,
  };
}
