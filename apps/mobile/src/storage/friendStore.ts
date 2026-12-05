import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PublicFriendProfile } from '../domain/friendCode.ts';

const KEY = 'levelup.friends.v1';

export type FriendState = {
  friends: PublicFriendProfile[];
};

export function createEmptyFriendState(): FriendState {
  return { friends: [] };
}

export function parseStoredFriendState(raw: string | null): FriendState {
  if (!raw) return createEmptyFriendState();
  try {
    const parsed = JSON.parse(raw) as Partial<FriendState>;
    if (!parsed || typeof parsed !== 'object') return createEmptyFriendState();
    return {
      friends: Array.isArray(parsed.friends) ? (parsed.friends as PublicFriendProfile[]) : [],
    };
  } catch {
    return createEmptyFriendState();
  }
}

export type FriendRepository = {
  load: () => Promise<FriendState>;
  save: (state: FriendState) => Promise<void>;
};

export function createMemoryFriendRepository(seed?: FriendState): FriendRepository {
  let state = seed ? structuredClone(seed) : createEmptyFriendState();
  return {
    async load() {
      return structuredClone(state);
    },
    async save(next) {
      state = structuredClone(next);
    },
  };
}

export function createAsyncFriendRepository(): FriendRepository {
  return {
    async load() {
      return parseStoredFriendState(await AsyncStorage.getItem(KEY));
    },
    async save(state) {
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    },
  };
}
