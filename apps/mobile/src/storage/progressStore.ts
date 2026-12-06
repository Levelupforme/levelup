import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialStreakState, type StreakState } from '../domain/streak.ts';

const KEY = 'levelup.progress.v1';

export type ProgressProfile = {
  xp: number;
  points: number;
  bond: number;
  streak: StreakState;
  awardedCheckins: string[];
  stickers: string[];
  lastReaction: string | null;
  displayName: string;
};

export type ProgressRepository = {
  load: () => Promise<ProgressProfile>;
  save: (profile: ProgressProfile) => Promise<void>;
};

export function createEmptyProfile(): ProgressProfile {
  return {
    xp: 0,
    points: 0,
    bond: 0,
    streak: initialStreakState(),
    awardedCheckins: [],
    stickers: [],
    lastReaction: null,
    displayName: '친구',
  };
}

function isStreakState(value: unknown): value is StreakState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.current === 'number' &&
    typeof s.longest === 'number' &&
    (s.lastSettledDayISO === null || typeof s.lastSettledDayISO === 'string') &&
    Array.isArray(s.claimedMilestones)
  );
}

export function parseStoredProfile(raw: string | null): ProgressProfile {
  if (!raw) return createEmptyProfile();
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressProfile>;
    if (!parsed || typeof parsed !== 'object') return createEmptyProfile();
    const empty = createEmptyProfile();
    return {
      xp: typeof parsed.xp === 'number' ? parsed.xp : empty.xp,
      points: typeof parsed.points === 'number' ? parsed.points : empty.points,
      bond: typeof parsed.bond === 'number' ? parsed.bond : empty.bond,
      streak: isStreakState(parsed.streak) ? parsed.streak : empty.streak,
      awardedCheckins: Array.isArray(parsed.awardedCheckins)
        ? parsed.awardedCheckins.filter((x): x is string => typeof x === 'string')
        : empty.awardedCheckins,
      stickers: Array.isArray(parsed.stickers)
        ? parsed.stickers.filter((x): x is string => typeof x === 'string')
        : empty.stickers,
      lastReaction:
        typeof parsed.lastReaction === 'string' || parsed.lastReaction === null
          ? (parsed.lastReaction ?? null)
          : empty.lastReaction,
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim().slice(0, 20)
          : empty.displayName,
    };
  } catch {
    return createEmptyProfile();
  }
}

export function createMemoryProgressRepository(seed?: ProgressProfile): ProgressRepository {
  let profile = seed ? structuredClone(seed) : createEmptyProfile();
  return {
    async load() {
      return structuredClone(profile);
    },
    async save(next) {
      profile = structuredClone(next);
    },
  };
}

export function createAsyncProgressRepository(): ProgressRepository {
  return {
    async load() {
      const raw = await AsyncStorage.getItem(KEY);
      return parseStoredProfile(raw);
    },
    async save(profile) {
      await AsyncStorage.setItem(KEY, JSON.stringify(profile));
    },
  };
}
