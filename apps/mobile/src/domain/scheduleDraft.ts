import { parseAssistantIntent, type AssistantIntent } from './assistantIntent.ts';
import { classifyTheme, type LifeTheme } from './lifeTheme.ts';

export type ScheduleDraftSlots = {
  title: string;
  dayISO: string;
  startHM: string | null;
  endHM: string | null;
  place: string | null;
  notes: string | null;
  theme: LifeTheme;
};

export type InterviewQuestion = {
  id: 'start' | 'end' | 'place';
  prompt: string;
};

export type ScheduleCreateInput = {
  title: string;
  kind: 'event';
  category: LifeTheme;
  startsAt: string;
  endsAt: string;
  place?: string;
  notes?: string;
};

const KNOWN_PLACES = ['헬스장', '헬스', '회사', '교회', '카페', '공원', '사무실', '집', 'gym'];
const CREATE_HINT = /운동|약속|미팅|넣어|추가/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toHM(hour: number, minute: number): string | null {
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function meridiemBefore(text: string, matchStart: number): string {
  const matches = [...text.slice(0, matchStart).matchAll(/오전|오후|\bam\b|\bpm\b/gi)];
  return (matches.at(-1)?.[0] ?? '').toLowerCase();
}

function applyMeridiem(hour: number, text: string, matchStart: number): number {
  const meridiem = meridiemBefore(text, matchStart);
  if (meridiem === '오후' || meridiem === 'pm') {
    if (hour < 12) hour += 12;
  } else if (meridiem === '오전' || meridiem === 'am') {
    if (hour === 12) hour = 0;
  } else if (/저녁|밤/.test(text) && hour < 12) {
    hour += 12;
  }
  return hour;
}

function parseClock(
  hourStr: string,
  minuteStr: string | undefined,
  text: string,
  matchStart: number,
): string | null {
  return toHM(applyMeridiem(Number(hourStr), text, matchStart), minuteStr ? Number(minuteStr) : 0);
}

/** "3시간", "1시간 30분", "30분 동안" → minutes. "N시간" is a duration, never a clock. */
function extractDurationMinutes(text: string): number | null {
  const hours = text.match(/(\d{1,2})\s*시간(?:\s*(\d{1,2})\s*분)?/);
  if (hours) return Number(hours[1]) * 60 + (hours[2] ? Number(hours[2]) : 0);
  const mins = text.match(/(\d{1,3})\s*분\s*동안/);
  return mins ? Number(mins[1]) : null;
}

function extractTimes(text: string): { startHM: string | null; endHM: string | null } {
  let startHM: string | null = null;
  let endHM: string | null = null;

  const from = text.match(/(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분)?부터/);
  if (from) startHM = parseClock(from[1], from[2], text, from.index ?? 0);

  const until = text.match(/(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분)?까지/);
  if (until) endHM = parseClock(until[1], until[2], text, until.index ?? 0);

  const plains: string[] = [];
  for (const m of text.matchAll(/(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분(?!\s*동안))?(?!부터|까지)/g)) {
    const hm = parseClock(m[1], m[2], text, m.index ?? 0);
    if (hm) plains.push(hm);
  }
  for (const m of text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)) {
    const hm = toHM(applyMeridiem(Number(m[1]), text, m.index ?? 0), Number(m[2]));
    if (hm) plains.push(hm);
  }

  for (const hm of plains) {
    if (!startHM) startHM = hm;
    else if (!endHM && hm !== startHM) endHM = hm;
  }

  return { startHM, endHM };
}

function extractPlace(text: string): string | null {
  const at = text.match(/([가-힣A-Za-z]+?)에서/);
  if (at) return at[1];
  for (const place of KNOWN_PLACES) {
    if (text.includes(place)) return place === '헬스' ? '헬스장' : place;
  }
  return null;
}

function extractTitle(text: string): string {
  let t = text
    .replace(/오전|오후|아침|저녁|밤|am|pm/gi, ' ')
    .replace(/\d{1,2}\s*시간(?:\s*\d{1,2}\s*분)?(?:\s*동안)?/g, ' ')
    .replace(/\d{1,3}\s*분\s*동안/g, ' ')
    .replace(/\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?(?:부터|까지|에)?/g, ' ')
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, ' ')
    .replace(/[가-힣A-Za-z]+\s*(?:이랑|랑|와|과|하고)/g, ' ')
    .replace(/[가-힣A-Za-z]+에서/g, ' ');
  for (const place of KNOWN_PLACES) {
    t = t.replace(new RegExp(place, 'g'), ' ');
  }
  t = t.replace(/부터|까지/g, ' ').replace(/\s+/g, ' ').trim();
  return t || '새 일정';
}

export function parseScheduleUtterance(text: string, dayISO: string): ScheduleDraftSlots {
  const { startHM, endHM: clockEnd } = extractTimes(text);
  const duration = extractDurationMinutes(text);
  const endHM = clockEnd ?? (startHM && duration ? addMinutes(startHM, duration) : null);
  const title = extractTitle(text);
  return {
    title,
    dayISO,
    startHM,
    endHM,
    place: extractPlace(text),
    notes: null,
    theme: classifyTheme(title),
  };
}

export function missingInterviewQuestions(
  slots: ScheduleDraftSlots,
  opts: { sensitiveEnabled: boolean },
): InterviewQuestion[] {
  const qs: InterviewQuestion[] = [];
  if (!slots.startHM) {
    qs.push({ id: 'start', prompt: '몇 시에 하세요?' });
  }
  if (!slots.endHM) {
    qs.push({ id: 'end', prompt: '언제까지 할 예정이세요?' });
  }
  if (opts.sensitiveEnabled && !slots.place) {
    qs.push({ id: 'place', prompt: '어디서 하세요? (가능하면 정확한 장소)' });
  }
  return qs;
}

export function applyInterviewAnswer(
  slots: ScheduleDraftSlots,
  questionId: InterviewQuestion['id'],
  answer: string,
): ScheduleDraftSlots {
  const trimmed = answer.trim();
  if (questionId === 'start') {
    const parsed = extractTimes(trimmed);
    return { ...slots, startHM: parsed.startHM ?? parsed.endHM };
  }
  if (questionId === 'end') {
    const duration = extractDurationMinutes(trimmed);
    if (duration && slots.startHM) return { ...slots, endHM: addMinutes(slots.startHM, duration) };
    const parsed = extractTimes(trimmed);
    return { ...slots, endHM: parsed.endHM ?? parsed.startHM };
  }
  return { ...slots, place: extractPlace(trimmed) ?? (trimmed || null) };
}

export function buildConfirmDraft(
  slots: ScheduleDraftSlots,
  opts: { sensitiveEnabled: boolean; homeLabel?: string },
): { slots: ScheduleDraftSlots; travelHint: string | null } {
  const homeLabel = opts.homeLabel ?? '집';
  const travelHint =
    opts.sensitiveEnabled && slots.place
      ? `${homeLabel}에서 ${slots.place}까지 이동이 필요할 수 있어요`
      : null;
  return { slots, travelHint };
}

function addMinutes(hm: string, minutes: number): string {
  const [h, m] = hm.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${pad2(nh)}:${pad2(nm)}`;
}

function toISO(dayISO: string, hm: string, extraDays = 0): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  const [h, min] = hm.split(':').map(Number);
  return new Date(y, m - 1, d + extraDays, h, min, 0, 0).toISOString();
}

export function slotsToCreateInput(slots: ScheduleDraftSlots): ScheduleCreateInput {
  if (!slots.startHM) {
    throw new Error('시작 시간이 필요해요.');
  }
  const startHM = slots.startHM;
  const endHM = slots.endHM ?? addMinutes(startHM, 60);
  const startsAt = toISO(slots.dayISO, startHM);
  let endsAt = toISO(slots.dayISO, endHM);
  if (endsAt <= startsAt) {
    endsAt = toISO(slots.dayISO, endHM, 1);
  }
  const input: ScheduleCreateInput = {
    title: slots.title,
    kind: 'event',
    category: slots.theme,
    startsAt,
    endsAt,
  };
  if (slots.place) input.place = slots.place;
  if (slots.notes) input.notes = slots.notes;
  return input;
}

function isLookupIntent(type: AssistantIntent['type']): boolean {
  switch (type) {
    case 'today':
    case 'week':
    case 'review_summary':
    case 'theme_week':
    case 'theme_month':
    case 'plan_week':
    case 'plan_month':
    case 'suggest_slot':
    case 'help':
      return true;
    default:
      return false;
  }
}

export function shouldStartDraftSession(text: string, dayISO: string): boolean {
  const intent = parseAssistantIntent(text);
  if (isLookupIntent(intent.type)) return false;
  const slots = parseScheduleUtterance(text, dayISO);
  if (slots.startHM) return true;
  return CREATE_HINT.test(text);
}
