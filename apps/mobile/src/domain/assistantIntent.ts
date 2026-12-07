export type AssistantIntent =
  | { type: 'today' }
  | { type: 'week' }
  | { type: 'review_summary' }
  | { type: 'suggest_slot' }
  | { type: 'theme_week' }
  | { type: 'theme_month' }
  | { type: 'plan_week' }
  | { type: 'plan_month' }
  | { type: 'add_event'; title: string; hour: number; minute: number }
  | { type: 'help' }
  | { type: 'unknown' };

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseKoreanHour(text: string): { hour: number; minute: number } | null {
  const ampm = text.match(/(오전|오후|am|pm)?\s*(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분)?/i);
  if (ampm) {
    let hour = Number(ampm[2]);
    const minute = ampm[3] ? Number(ampm[3]) : 0;
    const meridiem = (ampm[1] ?? '').toLowerCase();
    if (meridiem === '오후' || meridiem === 'pm') {
      if (hour < 12) hour += 12;
    } else if (meridiem === '오전' || meridiem === 'am') {
      if (hour === 12) hour = 0;
    } else if (/저녁|밤/.test(text) && hour < 12) {
      hour += 12;
    } else if (hour <= 7 && /넣어|추가|일정/.test(text)) {
      hour += 12;
    }
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return { hour, minute };
  }
  const h24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (h24) return { hour: Number(h24[1]), minute: Number(h24[2]) };
  return null;
}

function extractTitle(text: string): string {
  let t = text
    .replace(/오늘|내일|저녁|아침|오후|오전/g, ' ')
    .replace(/\d{1,2}\s*시(?!간)(?:\s*\d{1,2}\s*분)?/g, ' ')
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, ' ')
    .replace(/넣어줘|추가해줘|추가해|넣어|추가|해줘|please|add/gi, ' ')
    .replace(/에\s+/g, ' ')
    .trim();
  t = t.replace(/\s+/g, ' ').trim();
  return t || '새 일정';
}

export function parseAssistantIntent(raw: string): AssistantIntent {
  const text = normalize(raw);
  if (!text) return { type: 'unknown' };

  if (/도움|help|명령어|뭐 할 수/.test(text)) return { type: 'help' };

  if (/월\s*간\s*계획|연\s*간\s*계획|월·연|월연\s*계획|month\s*plan|year\s*plan/.test(text)) {
    return { type: 'plan_month' };
  }
  if (/주간\s*계획|다음\s*주\s*계획|계획\s*세션|week\s*plan\s*session|plan\s*next\s*week/.test(text)) {
    return { type: 'plan_week' };
  }
  if (/다음\s*주/.test(text) && /짜|계획|세션/.test(text)) return { type: 'plan_week' };

  if (/테마|시간\s*분배|밸런스|균형/.test(text) && /달|월|month/.test(text)) {
    return { type: 'theme_month' };
  }
  if (/테마|시간\s*분배|밸런스|균형|어디에\s*시간/.test(text)) {
    return { type: 'theme_week' };
  }
  if (/이번\s*달/.test(text) && /시간|테마|통계/.test(text)) return { type: 'theme_month' };
  if (/이번\s*주/.test(text) && /시간|테마|통계/.test(text)) return { type: 'theme_week' };

  if (/회고|review/.test(text) && /요약|summary|정리/.test(text)) {
    return { type: 'review_summary' };
  }
  if (/회고\s*요약|요약.*회고/.test(text)) return { type: 'review_summary' };

  if (/이번\s*주|week/.test(text) && /일정|스케줄|plan|보여/.test(text)) {
    return { type: 'week' };
  }
  if (/^(이번\s*주|week)\b/.test(text)) return { type: 'week' };

  if (/오늘/.test(text) && /일정|스케줄|뭐야|보여|확인/.test(text)) return { type: 'today' };
  if (/today/.test(text) && /schedule|plan|list/.test(text)) return { type: 'today' };
  if (/^오늘\s*일정|^today\b/.test(text)) return { type: 'today' };

  if (/빈\s*시간|남는\s*시간|suggest|비어|넣을\s*시간|운동\s*넣을/.test(text)) {
    return { type: 'suggest_slot' };
  }

  if (/넣어|추가|add/.test(text)) {
    const time = parseKoreanHour(text);
    if (time) {
      return { type: 'add_event', title: extractTitle(raw), hour: time.hour, minute: time.minute };
    }
  }

  return { type: 'unknown' };
}
