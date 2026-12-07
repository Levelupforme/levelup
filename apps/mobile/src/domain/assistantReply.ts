import type { ScheduleItem } from './schedule.ts';
import type { AssistantIntent } from './assistantIntent.ts';
import { classifyTheme, type LifeTheme } from './lifeTheme.ts';
import type { DailyReview } from './review.ts';
import { findConflicts, summarizeConflicts } from './scheduleConflict.ts';
import { explainThemeBalance, themeMinutesForMonth, themeMinutesForWeek } from './themeTime.ts';
import { weekStartMondayISO, formatDayISO, parseDayParts } from './weeklyCheck.ts';

export type AssistantProposal = {
  title: string;
  startsAt: string;
  endsAt: string;
  category: LifeTheme;
  kind: 'event' | 'task';
  place?: string;
  notes?: string;
};

export type AssistantNavigate = '/plan/week' | '/plan/month';

export type AssistantReply = {
  text: string;
  proposal?: AssistantProposal;
  navigate?: AssistantNavigate;
};

export type AssistantContext = {
  dayISO: string;
  items: ScheduleItem[];
  reviews: DailyReview[];
};

function dayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatClock(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
}

function itemsOnDay(items: ScheduleItem[], dayISO: string): ScheduleItem[] {
  return items
    .filter((item) => dayKey(item.startsAt) === dayISO)
    .sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
}

function listItems(items: ScheduleItem[]): string {
  if (items.length === 0) return '일정이 없어요.';
  return items.map((item) => `· ${formatClock(item.startsAt)} ${item.title}`).join('\n');
}

function localISOAt(dayISO: string, hour: number, minute: number): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findEveningSlots(items: ScheduleItem[], dayISO: string, limit = 3): { hour: number; minute: number }[] {
  const dayItems = itemsOnDay(items, dayISO);
  const slots: { hour: number; minute: number }[] = [];
  for (let hour = 18; hour <= 20; hour += 1) {
    const start = new Date(localISOAt(dayISO, hour, 0)).getTime();
    const end = start + 60 * 60_000;
    const busy = dayItems.some((item) => {
      const s = new Date(item.startsAt).getTime();
      const e = new Date(item.endsAt).getTime();
      return overlaps(start, end, s, e);
    });
    if (!busy) slots.push({ hour, minute: 0 });
    if (slots.length >= limit) break;
  }
  return slots;
}

export function buildAssistantReply(intent: AssistantIntent, ctx: AssistantContext): AssistantReply {
  switch (intent.type) {
    case 'today': {
      const todays = itemsOnDay(ctx.items, ctx.dayISO);
      return { text: `오늘(${ctx.dayISO}) 일정\n${listItems(todays)}` };
    }
    case 'week': {
      const start = weekStartMondayISO(ctx.dayISO);
      const { date } = parseDayParts(start);
      const lines: string[] = [];
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(date);
        d.setDate(date.getDate() + i);
        const dayISO = formatDayISO(d);
        const count = itemsOnDay(ctx.items, dayISO).length;
        lines.push(`· ${dayISO}: ${count}개`);
      }
      return { text: `이번 주 일정 요약\n${lines.join('\n')}` };
    }
    case 'theme_week':
      return { text: explainThemeBalance(themeMinutesForWeek(ctx.items, ctx.dayISO), '이번 주') };
    case 'theme_month':
      return { text: explainThemeBalance(themeMinutesForMonth(ctx.items, ctx.dayISO), '이번 달') };
    case 'review_summary': {
      const latest = [...ctx.reviews].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
      if (!latest) return { text: '아직 회고가 없어요. 프로필에서 오늘 회고를 남겨 보세요.' };
      const rate = Math.round((latest.metrics.completionRate ?? 0) * 100);
      return {
        text: `최근 회고 (${latest.dayISO})\n이행률 ${rate}%\n${latest.memo.trim() || '메모 없음'}`,
      };
    }
    case 'suggest_slot': {
      const slots = findEveningSlots(ctx.items, ctx.dayISO);
      if (slots.length === 0) {
        return { text: '오늘 저녁(18–21시)에 비어 있는 1시간 블록이 없어요.' };
      }
      const lines = slots.map((s) => `· ${s.hour}:00`).join('\n');
      return {
        text: `오늘 저녁에 넣을 수 있는 시간이에요.\n${lines}\n예: "저녁 7시에 운동 넣어줘"`,
      };
    }
    case 'plan_week':
      return {
        text: '다음 주 계획 세션으로 이동할까요? 아래 버튼을 누르면 열려요. (Lv3 이상)',
        navigate: '/plan/week',
      };
    case 'plan_month':
      return {
        text: '월·연 계획 세션으로 이동할까요? 아래 버튼을 누르면 열려요. (Lv5 이상)',
        navigate: '/plan/month',
      };
    case 'add_event': {
      const startsAt = localISOAt(ctx.dayISO, intent.hour, intent.minute);
      const endsAt = new Date(new Date(startsAt).getTime() + 60 * 60_000).toISOString();
      const conflicts = findConflicts(ctx.items, { startsAt, endsAt });
      const conflictNote = conflicts.length > 0 ? `\n주의: ${summarizeConflicts(conflicts)}` : '';
      return {
        text: `${intent.hour}:${String(intent.minute).padStart(2, '0')}에 "${intent.title}"을(를) 넣을까요? 확인하면 캘린더에 추가해요.${conflictNote}`,
        proposal: {
          title: intent.title,
          startsAt,
          endsAt,
          category: classifyTheme(intent.title),
          kind: 'event',
        },
      };
    }
    case 'help':
      return {
        text: '이렇게 물어보세요.\n· 오늘 일정\n· 이번 주 일정\n· 이번 주 테마\n· 이번 달 시간\n· 주간 계획\n· 월간 계획\n· 회고 요약\n· 빈 시간 찾아줘\n· 저녁 7시에 운동 넣어줘',
      };
    default:
      return {
        text: '아직 잘 모르겠어요. "도움말"을 입력해 보세요.',
      };
  }
}
