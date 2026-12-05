import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Quest } from '../domain/quest.ts';

const KEY = 'levelup.quests.v1';

export type QuestState = {
  quests: Quest[];
};

export function createEmptyQuestState(): QuestState {
  return { quests: [] };
}

export function parseStoredQuestState(raw: string | null): QuestState {
  if (!raw) return createEmptyQuestState();
  try {
    const parsed = JSON.parse(raw) as Partial<QuestState>;
    if (!parsed || typeof parsed !== 'object') return createEmptyQuestState();
    return {
      quests: Array.isArray(parsed.quests) ? (parsed.quests as Quest[]) : [],
    };
  } catch {
    return createEmptyQuestState();
  }
}

export type QuestRepository = {
  load: () => Promise<QuestState>;
  save: (state: QuestState) => Promise<void>;
};

export function createMemoryQuestRepository(seed?: QuestState): QuestRepository {
  let state = seed ? structuredClone(seed) : createEmptyQuestState();
  return {
    async load() {
      return structuredClone(state);
    },
    async save(next) {
      state = structuredClone(next);
    },
  };
}

export function createAsyncQuestRepository(): QuestRepository {
  return {
    async load() {
      return parseStoredQuestState(await AsyncStorage.getItem(KEY));
    },
    async save(state) {
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    },
  };
}
