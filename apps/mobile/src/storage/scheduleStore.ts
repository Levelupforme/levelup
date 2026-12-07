import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeTheme } from '../domain/lifeTheme.ts';
import type { ScheduleItem } from '../domain/schedule.ts';

const KEY = 'levelup.schedules.v1';

export type ScheduleRepository = {
  load: () => Promise<ScheduleItem[]>;
  save: (items: ScheduleItem[]) => Promise<void>;
};

function normalizeItem(raw: ScheduleItem): ScheduleItem {
  return {
    ...raw,
    category: normalizeTheme(raw.category),
    ...(raw.place !== undefined ? { place: raw.place } : {}),
    ...(raw.people !== undefined ? { people: raw.people } : {}),
    ...(raw.notes !== undefined ? { notes: raw.notes } : {}),
  };
}

export function parseStoredSchedules(raw: string | null): ScheduleItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as ScheduleItem[]).map(normalizeItem);
  } catch {
    return [];
  }
}

export function createMemoryScheduleRepository(seed: ScheduleItem[] = []): ScheduleRepository {
  let items = [...seed];

  return {
    async load() {
      return [...items];
    },
    async save(next) {
      items = [...next];
    },
  };
}

export function createAsyncScheduleRepository(): ScheduleRepository {
  return {
    async load() {
      const raw = await AsyncStorage.getItem(KEY);
      return parseStoredSchedules(raw);
    },
    async save(items) {
      await AsyncStorage.setItem(KEY, JSON.stringify(items));
    },
  };
}
