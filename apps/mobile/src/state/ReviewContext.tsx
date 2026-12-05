import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { reactionFor } from '../domain/character';
import { canWriteDiary, createDiaryEntry, type GrowthDiaryEntry } from '../domain/growthDiary';
import { computeDayMetrics, createDailyReview, type DayMetrics } from '../domain/review';
import { isSunday, summarizeWeek, weekRangeContaining, weekStartMondayISO } from '../domain/weeklyCheck';
import {
  BOND_WEEKLY_CHECK,
  POINTS_DAILY_REVIEW,
  POINTS_WEEKLY_CHECK,
  XP_DAILY_REVIEW,
  XP_DIARY,
  XP_WEEKLY_CHECK,
} from '../domain/xp';
import {
  createAsyncReviewRepository,
  createEmptyReviewState,
  ensureDiaryWeek,
  type ReviewState,
} from '../storage/reviewStore';
import { registerSyncApplier } from '../api/syncApply';
import { scheduleSyncDebounced } from '../api/syncBus';
import { useProgress } from './ProgressContext';
import { useSchedule } from './ScheduleContext';

type SubmitResult = { ok: boolean; reason?: string };

type ReviewContextValue = {
  ready: boolean;
  state: ReviewState;
  metricsFor: (dayISO: string) => DayMetrics;
  hasReviewFor: (dayISO: string) => boolean;
  diaryEligibleToday: boolean;
  submitDailyReview: (dayISO: string, memo: string) => Promise<SubmitResult>;
  submitWeeklyCheck: (memo: string) => Promise<SubmitResult>;
  submitDiary: (body: string, visibility: 'private' | 'public') => Promise<SubmitResult>;
};

const ReviewContext = createContext<ReviewContextValue | null>(null);
const repo = createAsyncReviewRepository();

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function wroteDiaryThisWeek(diaries: GrowthDiaryEntry[], weekStartISO: string) {
  const { end } = weekRangeContaining(weekStartISO);
  return diaries.some((entry) => entry.dayISO >= weekStartISO && entry.dayISO <= end);
}

export function ReviewProvider({ children }: { children: ReactNode }) {
  const { items, ready: scheduleReady } = useSchedule();
  const { ready: progressReady, applyReward } = useProgress();
  const [state, setState] = useState<ReviewState>(() => createEmptyReviewState('seed_default'));
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const stateRef = useRef(state);
  const itemsRef = useRef(items);
  const scheduleReadyRef = useRef(scheduleReady);
  const progressReadyRef = useRef(progressReady);
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());
  const submitChain = useRef<Promise<unknown>>(Promise.resolve());
  readyRef.current = ready;
  stateRef.current = state;
  itemsRef.current = items;
  scheduleReadyRef.current = scheduleReady;
  progressReadyRef.current = progressReady;

  const persistFrom = useCallback(async (updater: (prev: ReviewState) => ReviewState) => {
    const next = await new Promise<ReviewState>((resolve) => {
      setState((prev) => {
        const updated = updater(prev);
        resolve(updated);
        return updated;
      });
    });
    stateRef.current = next;
    let saved = true;
    saveChain.current = saveChain.current.then(() => repo.save(next)).catch(() => {
      saved = false;
    });
    await saveChain.current;
    if (saved) scheduleSyncDebounced();
    return next;
  }, []);

  useEffect(() => {
    return registerSyncApplier('reviews', (data) => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      const next = data as ReviewState;
      stateRef.current = next;
      setState(next);
    });
  }, []);

  useEffect(() => {
    (async () => {
      const freshSeed = `seed_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      let loaded = createEmptyReviewState(freshSeed);
      try {
        loaded = await repo.load();
      } catch {
        loaded = createEmptyReviewState(freshSeed);
      }
      let shouldSave = false;
      if (loaded.seed === 'seed_default') {
        loaded = { ...loaded, seed: freshSeed };
        shouldSave = true;
      }
      const ensured = ensureDiaryWeek(loaded, localDayISO());
      if (ensured !== loaded) shouldSave = true;
      if (shouldSave) {
        saveChain.current = saveChain.current.then(() => repo.save(ensured)).catch(() => undefined);
        await saveChain.current;
      }
      setState(ensured);
      setReady(true);
    })();
  }, []);

  // Roll diary week when the calendar week changes or the app returns to foreground.
  useEffect(() => {
    if (!ready) return;

    const refreshDiaryWeek = () => {
      const today = localDayISO();
      const weekStart = weekStartMondayISO(today);
      const current = stateRef.current;
      if (current.diaryWeekStartISO === weekStart && current.diaryDayISO) return;
      void persistFrom((prev) => ensureDiaryWeek(prev, today));
    };

    refreshDiaryWeek();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshDiaryWeek();
    });
    return () => sub.remove();
  }, [ready, persistFrom]);

  const enqueueSubmit = useCallback((task: () => Promise<SubmitResult>) => {
    const run = submitChain.current.then(task, task);
    submitChain.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const submitDailyReview = useCallback(
    (dayISO: string, memo: string) =>
      enqueueSubmit(async () => {
        if (!readyRef.current || !scheduleReadyRef.current || !progressReadyRef.current) {
          return { ok: false, reason: 'not-ready' };
        }
        let created = false;
        await persistFrom((prev) => {
          if (prev.reviews.some((review) => review.dayISO === dayISO)) return prev;
          created = true;
          return {
            ...prev,
            reviews: [
              ...prev.reviews,
              createDailyReview({
                dayISO,
                items: itemsRef.current,
                memo,
                nowISO: new Date().toISOString(),
              }),
            ],
          };
        });
        if (!created) return { ok: false, reason: 'already' };
        const rewarded = await applyReward({
          xp: XP_DAILY_REVIEW,
          points: POINTS_DAILY_REVIEW,
          bond: 2,
          reaction: reactionFor('review'),
        });
        if (!rewarded) return { ok: false, reason: 'not-ready' };
        return { ok: true };
      }),
    [applyReward, enqueueSubmit, persistFrom],
  );

  const submitWeeklyCheck = useCallback(
    (memo: string) =>
      enqueueSubmit(async () => {
        if (!readyRef.current || !progressReadyRef.current) {
          return { ok: false, reason: 'not-ready' };
        }
        const today = localDayISO();
        if (!isSunday(today)) return { ok: false, reason: 'not-sunday' };
        const weekStart = weekStartMondayISO(today);
        let created = false;
        await persistFrom((prev) => {
          if (prev.weeklyChecks.some((check) => check.weekStartISO === weekStart)) return prev;
          created = true;
          return { ...prev, weeklyChecks: [...prev.weeklyChecks, summarizeWeek(prev.reviews, weekStart, memo)] };
        });
        if (!created) return { ok: false, reason: 'already' };
        const rewarded = await applyReward({
          xp: XP_WEEKLY_CHECK,
          points: POINTS_WEEKLY_CHECK,
          bond: BOND_WEEKLY_CHECK,
          reaction: reactionFor('weekly'),
        });
        if (!rewarded) return { ok: false, reason: 'not-ready' };
        return { ok: true };
      }),
    [applyReward, enqueueSubmit, persistFrom],
  );

  const submitDiary = useCallback(
    (body: string, visibility: 'private' | 'public') =>
      enqueueSubmit(async () => {
        if (!readyRef.current || !scheduleReadyRef.current || !progressReadyRef.current) {
          return { ok: false, reason: 'not-ready' };
        }
        const today = localDayISO();
        let current = stateRef.current;
        const ensured = ensureDiaryWeek(current, today);
        current = ensured === current ? ensured : await persistFrom((prev) => ensureDiaryWeek(prev, today));
        const weekStart = current.diaryWeekStartISO ?? weekStartMondayISO(today);
        if (wroteDiaryThisWeek(current.diaries, weekStart)) return { ok: false, reason: 'already' };
        const metrics = computeDayMetrics(itemsRef.current, today);
        if (
          !canWriteDiary({
            dayISO: today,
            completionRate: metrics.completionRate,
            diaryDayISO: current.diaryDayISO ?? '',
            alreadyWrittenThisWeek: false,
          })
        ) {
          return { ok: false, reason: 'ineligible' };
        }
        const entry = createDiaryEntry({
          dayISO: today,
          body,
          visibility,
          nowISO: new Date().toISOString(),
        });
        if (entry.pointsSpent > 0) {
          const paid = await applyReward({ points: -entry.pointsSpent });
          if (!paid) return { ok: false, reason: 'insufficient' };
        }
        const rewarded = await applyReward({
          xp: XP_DIARY,
          bond: 2,
          reaction: reactionFor('diary'),
        });
        await persistFrom((prev) => ({ ...prev, diaries: [...prev.diaries, entry] }));
        if (!rewarded) return { ok: false, reason: 'not-ready' };
        return { ok: true };
      }),
    [applyReward, enqueueSubmit, persistFrom],
  );

  const todayISO = localDayISO();
  const metricsFor = useCallback((dayISO: string) => computeDayMetrics(items, dayISO), [items]);
  const hasReviewFor = useCallback(
    (dayISO: string) => state.reviews.some((review) => review.dayISO === dayISO),
    [state.reviews],
  );
  const diaryEligibleToday = useMemo(() => {
    const weekStart = state.diaryWeekStartISO ?? weekStartMondayISO(todayISO);
    return canWriteDiary({
      dayISO: todayISO,
      completionRate: computeDayMetrics(items, todayISO).completionRate,
      diaryDayISO: state.diaryDayISO ?? '',
      alreadyWrittenThisWeek: wroteDiaryThisWeek(state.diaries, weekStart),
    });
  }, [items, state.diaries, state.diaryDayISO, state.diaryWeekStartISO, todayISO]);

  const value = useMemo(
    () => ({
      ready,
      state,
      metricsFor,
      hasReviewFor,
      diaryEligibleToday,
      submitDailyReview,
      submitWeeklyCheck,
      submitDiary,
    }),
    [ready, state, metricsFor, hasReviewFor, diaryEligibleToday, submitDailyReview, submitWeeklyCheck, submitDiary],
  );

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}

export function useReview() {
  const ctx = useContext(ReviewContext);
  if (!ctx) throw new Error('useReview requires ReviewProvider');
  return ctx;
}
