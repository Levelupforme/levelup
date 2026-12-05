import { STREAK_THRESHOLD } from './progress.ts';

export const MILESTONE_DAYS = [3, 7, 14, 30] as const;

export type StreakState = {
  current: number;
  longest: number;
  lastSettledDayISO: string | null;
  claimedMilestones: number[];
};

export function initialStreakState(): StreakState {
  return { current: 0, longest: 0, lastSettledDayISO: null, claimedMilestones: [] };
}

export function settleStreak(
  state: StreakState,
  dayISO: string,
  rate: number,
  opts?: { skip?: boolean },
) {
  if (state.lastSettledDayISO === dayISO) {
    return { state, didIncrement: false, newMilestones: [] as number[] };
  }
  if (opts?.skip) {
    return {
      state: { ...state, lastSettledDayISO: dayISO },
      didIncrement: false,
      newMilestones: [] as number[],
    };
  }
  const success = rate >= STREAK_THRESHOLD;
  const current = success ? state.current + 1 : 0;
  const longest = Math.max(state.longest, current);
  const newMilestones = success
    ? MILESTONE_DAYS.filter((d) => current >= d && !state.claimedMilestones.includes(d))
    : [];
  return {
    state: {
      current,
      longest,
      lastSettledDayISO: dayISO,
      claimedMilestones: [...state.claimedMilestones, ...newMilestones],
    },
    didIncrement: success,
    newMilestones,
  };
}
