import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GrowthDiaryEntry } from '../domain/growthDiary.ts';
import { pickDiaryDayISO, weekStartMondayISO } from '../domain/growthDiary.ts';
import type { DailyReview } from '../domain/review.ts';
import type { WeeklySummary } from '../domain/weeklyCheck.ts';

const KEY = 'levelup.reviews.v1';

export type ReviewState = {
  seed: string;
  diaryWeekStartISO: string | null;
  diaryDayISO: string | null;
  reviews: DailyReview[];
  weeklyChecks: WeeklySummary[];
  diaries: GrowthDiaryEntry[];
};

export function createEmptyReviewState(seed = `seed_${Date.now().toString(36)}`): ReviewState {
  return {
    seed,
    diaryWeekStartISO: null,
    diaryDayISO: null,
    reviews: [],
    weeklyChecks: [],
    diaries: [],
  };
}

/** Ensure diary day for current week; returns possibly updated state (pure). */
export function ensureDiaryWeek(state: ReviewState, todayISO: string): ReviewState {
  const weekStart = weekStartMondayISO(todayISO);
  if (state.diaryWeekStartISO === weekStart && state.diaryDayISO) return state;
  return {
    ...state,
    diaryWeekStartISO: weekStart,
    diaryDayISO: pickDiaryDayISO(weekStart, state.seed),
  };
}

export function parseStoredReviewState(raw: string | null): ReviewState {
  if (!raw) return createEmptyReviewState('seed_default');
  try {
    const parsed = JSON.parse(raw) as Partial<ReviewState>;
    if (!parsed || typeof parsed !== 'object') return createEmptyReviewState('seed_default');
    const empty = createEmptyReviewState(typeof parsed.seed === 'string' ? parsed.seed : 'seed_default');
    return {
      seed: empty.seed,
      diaryWeekStartISO: typeof parsed.diaryWeekStartISO === 'string' ? parsed.diaryWeekStartISO : null,
      diaryDayISO: typeof parsed.diaryDayISO === 'string' ? parsed.diaryDayISO : null,
      reviews: Array.isArray(parsed.reviews) ? (parsed.reviews as DailyReview[]) : [],
      weeklyChecks: Array.isArray(parsed.weeklyChecks) ? (parsed.weeklyChecks as WeeklySummary[]) : [],
      diaries: Array.isArray(parsed.diaries) ? (parsed.diaries as GrowthDiaryEntry[]) : [],
    };
  } catch {
    return createEmptyReviewState('seed_default');
  }
}

export type ReviewRepository = {
  load: () => Promise<ReviewState>;
  save: (state: ReviewState) => Promise<void>;
};

export function createMemoryReviewRepository(seed?: ReviewState): ReviewRepository {
  let state = seed ? structuredClone(seed) : createEmptyReviewState('seed_mem');
  return {
    async load() {
      return structuredClone(state);
    },
    async save(next) {
      state = structuredClone(next);
    },
  };
}

export function createAsyncReviewRepository(): ReviewRepository {
  return {
    async load() {
      return parseStoredReviewState(await AsyncStorage.getItem(KEY));
    },
    async save(state) {
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    },
  };
}
