import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScheduleItem } from '../domain/schedule.ts';

const KEY = 'levelup.schedules.v1';

export type ScheduleRepository = {
  load: () => Promise<ScheduleItem[]>;
  save: (items: ScheduleItem[]) => Promise<void>;
};

export function parseStoredSchedules(raw: string | null): ScheduleItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ScheduleItem[]) : [];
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
