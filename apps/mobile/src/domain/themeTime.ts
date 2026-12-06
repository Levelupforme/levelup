import type { ScheduleItem } from './schedule.ts';
import {
  LIFE_THEMES,
  normalizeTheme,
  themeLabel,
  type LifeTheme,
} from './lifeTheme.ts';
import { formatDayISO, parseDayParts, weekStartMondayISO } from './weeklyCheck.ts';

export type ThemeMinutes = Record<LifeTheme, number>;

export function emptyThemeMinutes(): ThemeMinutes {
  return { body: 0, mind: 0, spirit: 0, bond: 0, life: 0 };
}

export function durationMinutes(item: ScheduleItem): number {
  if (item.status === 'skipped') return 0;
  const ms = new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.round(ms / 60_000);
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function accumulateThemeMinutes(items: ScheduleItem[]): ThemeMinutes {
  const out = emptyThemeMinutes();
  for (const item of items) {
    const mins = durationMinutes(item);
    if (mins <= 0) continue;
    const theme = normalizeTheme(item.category);
    out[theme] += mins;
  }
  return out;
}

export function themeMinutesForDay(items: ScheduleItem[], dayISO: string): ThemeMinutes {
  return accumulateThemeMinutes(items.filter((i) => dayKey(i.startsAt) === dayISO));
}

export function themeMinutesForWeek(items: ScheduleItem[], dayISO: string): ThemeMinutes {
  const start = weekStartMondayISO(dayISO);
  const { date } = parseDayParts(start);
  const days = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(date);
    d.setDate(date.getDate() + i);
    days.add(formatDayISO(d));
  }
  return accumulateThemeMinutes(items.filter((i) => days.has(dayKey(i.startsAt))));
}

export function themeMinutesForMonth(items: ScheduleItem[], dayISO: string): ThemeMinutes {
  const { y, m } = parseDayParts(dayISO);
  const prefix = `${y}-${String(m).padStart(2, '0')}-`;
  return accumulateThemeMinutes(items.filter((i) => dayKey(i.startsAt).startsWith(prefix)));
}

export function totalMinutes(map: ThemeMinutes): number {
  return LIFE_THEMES.reduce((sum, t) => sum + map[t], 0);
}

export function topThemes(map: ThemeMinutes, limit = 3): { theme: LifeTheme; minutes: number; share: number }[] {
  const total = totalMinutes(map);
  return [...LIFE_THEMES]
    .map((theme) => ({
      theme,
      minutes: map[theme],
      share: total === 0 ? 0 : map[theme] / total,
    }))
    .filter((row) => row.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, limit);
}

export function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

export function explainThemeBalance(map: ThemeMinutes, periodLabel: string): string {
  const total = totalMinutes(map);
  if (total === 0) {
    return `${periodLabel}에 기록된 일정 시간이 아직 없어요. 일정을 넣으면 테마별 시간을 알려드릴게요.`;
  }
  const ranked = topThemes(map, 5);
  const lines = ranked.map(
    (row) => `· ${themeLabel(row.theme)} ${formatMinutes(row.minutes)} (${Math.round(row.share * 100)}%)`,
  );
  const top = ranked[0];
  const tip =
    top.theme === 'mind' && top.share >= 0.5
      ? '머리에 시간이 몰려 있어요. 몸이나 사이 일정을 조금 넣어보면 균형이 좋아질 거예요.'
      : top.theme === 'body' && top.share >= 0.45
        ? '몸 활동이 잘 채워져 있어요. 이 페이스를 유지해 보세요.'
        : top.theme === 'spirit' && top.share < 0.1
          ? '마음(회고·명상) 비중이 작아요. 짧은 회고만 넣어도 도움이 돼요.'
          : '가장 많이 쓴 테마를 기준으로 한 주를 돌아보면 좋아요.';
  return `${periodLabel} 테마 시간 (총 ${formatMinutes(total)})\n${lines.join('\n')}\n\n${tip}`;
}
