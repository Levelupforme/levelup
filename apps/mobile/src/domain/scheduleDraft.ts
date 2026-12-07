import { classifyTheme, type LifeTheme } from './lifeTheme.ts';

export type ScheduleDraftSlots = {
  title: string;
  dayISO: string;
  startHM: string | null;
  endHM: string | null;
  place: string | null;
  people: string | null;
  notes: string | null;
  theme: LifeTheme;
};

export type InterviewQuestion = {
  id: 'end' | 'place' | 'people';
  prompt: string;
};

export type ScheduleCreateInput = {
  title: string;
  kind: 'event';
  category: LifeTheme;
  startsAt: string;
  endsAt: string;
  place?: string;
  people?: string;
  notes?: string;
};

const KNOWN_PLACES = ['헬스장', '헬스', '회사', '교회', '카페', '공원', '사무실', '집', 'gym'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toHM(hour: number, minute: number): string | null {
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function parseClock(hourStr: string, minuteStr?: string | undefined): string | null {
  return toHM(Number(hourStr), minuteStr ? Number(minuteStr) : 0);
}

function extractTimes(text: string): { startHM: string | null; endHM: string | null } {
  let startHM: string | null = null;
  let endHM: string | null = null;

  const from = text.match(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?부터/);
  if (from) startHM = parseClock(from[1], from[2]);

  const until = text.match(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?까지/);
  if (until) endHM = parseClock(until[1], until[2]);

  const plains: string[] = [];
  for (const m of text.matchAll(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?(?!부터|까지)/g)) {
    const hm = parseClock(m[1], m[2]);
    if (hm) plains.push(hm);
  }
  for (const m of text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)) {
    const hm = toHM(Number(m[1]), Number(m[2]));
    if (hm) plains.push(hm);
  }

  for (const hm of plains) {
    if (!startHM) startHM = hm;
    else if (!endHM && hm !== startHM) endHM = hm;
  }

  return { startHM, endHM };
}

function extractPeople(text: string): string | null {
  const m = text.match(/([가-힣A-Za-z]+?)\s*(?:이랑|랑|와|과|하고)/);
  return m ? m[1] : null;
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
    .replace(/\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?(?:부터|까지)?/g, ' ')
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
  const { startHM, endHM } = extractTimes(text);
  const title = extractTitle(text);
  return {
    title,
    dayISO,
    startHM,
    endHM,
    place: extractPlace(text),
    people: extractPeople(text),
    notes: null,
    theme: classifyTheme(title),
  };
}

export function missingInterviewQuestions(
  slots: ScheduleDraftSlots,
  opts: { sensitiveEnabled: boolean },
): InterviewQuestion[] {
  const qs: InterviewQuestion[] = [];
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
  if (questionId === 'end') {
    const parsed = extractTimes(trimmed);
    return { ...slots, endHM: parsed.endHM ?? parsed.startHM };
  }
  if (questionId === 'place') {
    return { ...slots, place: extractPlace(trimmed) ?? (trimmed || null) };
  }
  const people = extractPeople(trimmed) ?? (trimmed || null);
  return { ...slots, people };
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

function toISO(dayISO: string, hm: string): string {
  return `${dayISO}T${hm}:00`;
}

export function slotsToCreateInput(slots: ScheduleDraftSlots): ScheduleCreateInput {
  const startHM = slots.startHM ?? '09:00';
  const endHM = slots.endHM ?? addMinutes(startHM, 60);
  const input: ScheduleCreateInput = {
    title: slots.title,
    kind: 'event',
    category: slots.theme,
    startsAt: toISO(slots.dayISO, startHM),
    endsAt: toISO(slots.dayISO, endHM),
  };
  if (slots.place) input.place = slots.place;
  if (slots.people) input.people = slots.people;
  if (slots.notes) input.notes = slots.notes;
  return input;
}
