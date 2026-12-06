import { classifyTheme, normalizeTheme, type LifeTheme } from './lifeTheme.ts';

export type ScheduleKind = 'event' | 'task';
export type ScheduleCategory = LifeTheme;
export type ScheduleStatus = 'pending' | 'in_progress' | 'completed' | 'partial' | 'missed' | 'skipped';

export type ScheduleItem = {
  id: string;
  title: string;
  kind: ScheduleKind;
  category: ScheduleCategory;
  startsAt: string;
  endsAt: string;
  status: ScheduleStatus;
  completedAt: string | null;
  /** Set after a successful Google Calendar export (idempotency). */
  googleEventId?: string;
  source?: 'google' | 'local';
};

export type CreateScheduleInput = {
  title: string;
  kind: ScheduleKind;
  category?: ScheduleCategory;
  startsAt: string;
  endsAt: string;
};

function newId(): string {
  return `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function dayKeyFromInstant(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createScheduleItem(input: CreateScheduleInput): ScheduleItem {
  const title = input.title.trim();
  return {
    id: newId(),
    title,
    kind: input.kind,
    category: input.category ? normalizeTheme(input.category) : classifyTheme(title),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    status: 'pending',
    completedAt: null,
  };
}

export function schedulesForDay(items: ScheduleItem[], dayISO: string): ScheduleItem[] {
  return items
    .filter((item) => dayKeyFromInstant(item.startsAt) === dayISO)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function toggleComplete(item: ScheduleItem, atISO: string = new Date().toISOString()): ScheduleItem {
  if (item.status === 'completed') {
    return { ...item, status: 'pending', completedAt: null };
  }
  return { ...item, status: 'completed', completedAt: atISO };
}
