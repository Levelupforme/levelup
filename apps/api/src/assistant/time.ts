const DEFAULT_TIME_ZONE = 'Asia/Seoul';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function safeTimeZone(tz?: string): string {
  if (typeof tz !== 'string') return DEFAULT_TIME_ZONE;
  const candidate = tz.trim();
  if (!candidate) return DEFAULT_TIME_ZONE;
  try {
    getFormatter(candidate);
    return candidate;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function partsInZone(date: Date, timeZone: string): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type === 'literal') continue;
    map[part.type] = Number.parseInt(part.value, 10);
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

export function parseDayISO(dayISO: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayISO.trim());
  if (!match) {
    throw new Error(`Invalid dayISO: ${dayISO}`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar dayISO: ${dayISO}`);
  }
  return { year, month, day };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function dayISOInZone(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO timestamp: ${iso}`);
  }
  const tz = safeTimeZone(timeZone);
  const p = partsInZone(date, tz);
  return `${String(p.year).padStart(4, '0')}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function clockInZone(
  iso: string,
  timeZone?: string,
): { hour: number; minute: number; hhmm: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ISO timestamp: ${iso}`);
  }
  const tz = safeTimeZone(timeZone);
  const p = partsInZone(date, tz);
  return {
    hour: p.hour,
    minute: p.minute,
    hhmm: `${pad2(p.hour)}:${pad2(p.minute)}`,
  };
}

export function zonedLocalToISO(
  dayISO: string,
  hour: number,
  minute: number,
  timeZone?: string,
): string {
  const { year, month, day } = parseDayISO(dayISO);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    throw new Error(`Invalid local time: ${hour}:${minute}`);
  }
  const tz = safeTimeZone(timeZone);
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guessMs = targetUtcMs;

  for (let i = 0; i < 3; i += 1) {
    const p = partsInZone(new Date(guessMs), tz);
    const zonedAsUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    const diffMs = targetUtcMs - zonedAsUtcMs;
    if (diffMs === 0) break;
    guessMs += diffMs;
  }

  return new Date(guessMs).toISOString();
}

export function addDaysISO(dayISO: string, deltaDays: number): string {
  const { year, month, day } = parseDayISO(dayISO);
  const d = new Date(Date.UTC(year, month - 1, day + Math.trunc(deltaDays)));
  return d.toISOString().slice(0, 10);
}

export function weekStartMondayISO(dayISO: string): string {
  const { year, month, day } = parseDayISO(dayISO);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysISO(dayISO, offsetToMonday);
}

export function diffDaysISO(fromDayISO: string, toDayISO: string): number {
  const a = parseDayISO(fromDayISO);
  const b = parseDayISO(toDayISO);
  const aMs = Date.UTC(a.year, a.month - 1, a.day);
  const bMs = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((bMs - aMs) / 86_400_000);
}

export function monthBoundsISO(dayISO: string): { startDayISO: string; endDayISO: string } {
  const { year, month } = parseDayISO(dayISO);
  const startDayISO = `${String(year).padStart(4, '0')}-${pad2(month)}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0));
  const endDayISO = lastDay.toISOString().slice(0, 10);
  return { startDayISO, endDayISO };
}
