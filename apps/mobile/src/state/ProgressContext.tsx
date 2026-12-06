import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  applyBond,
  conditionFromRate,
  reactionFor,
  STICKER_BY_MILESTONE,
  type CharacterCondition,
} from '../domain/character';
import { todayProgress } from '../domain/progress';
import { settleStreak } from '../domain/streak';
import { applyXp, levelFromXp, XP_CHECKIN, XP_DAY_STREAK, XP_MILESTONES, xpToNextLevel } from '../domain/xp';
import { registerSyncApplier } from '../api/syncApply';
import { scheduleSyncDebounced } from '../api/syncBus';
import { createAsyncProgressRepository, createEmptyProfile, type ProgressProfile } from '../storage/progressStore';
import { useSchedule } from './ScheduleContext';

type ProgressContextValue = {
  profile: ProgressProfile;
  ready: boolean;
  level: number;
  xpProgress: ReturnType<typeof xpToNextLevel>;
  condition: CharacterCondition;
  applyCheckin: (scheduleId: string, dayISO: string, completed: boolean) => Promise<void>;
  settleIfNeeded: (dayISO: string, rate: number, opts?: { skip?: boolean }) => Promise<void>;
  applyReward: (delta: {
    xp?: number;
    points?: number;
    bond?: number;
    reaction?: string;
  }) => Promise<boolean>;
  /** One-shot demo boost so quest flows are tryable before grinding XP. */
  applyDemoBoost: () => Promise<void>;
  setDisplayName: (name: string) => Promise<void>;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);
const repo = createAsyncProgressRepository();

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysISO(dayISO: string, delta: number): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return localDayISO(dt);
}

function awardKey(dayISO: string, scheduleId: string) {
  return `${dayISO}:${scheduleId}`;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { items, ready: scheduleReady } = useSchedule();
  const [profile, setProfile] = useState<ProgressProfile>(createEmptyProfile);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const didBootSettle = useRef(false);
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());
  readyRef.current = ready;

  useEffect(() => {
    return registerSyncApplier('progress', (data) => {
      if (data && typeof data === 'object' && !Array.isArray(data)) setProfile(data as ProgressProfile);
    });
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setProfile(await repo.load());
      } catch {
        setProfile(createEmptyProfile());
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: ProgressProfile) => ProgressProfile) => {
    const next = await new Promise<ProgressProfile>((resolve) => {
      setProfile((prev) => {
        const updated = updater(prev);
        resolve(updated);
        return updated;
      });
    });
    let saved = true;
    saveChain.current = saveChain.current.then(() => repo.save(next)).catch(() => {
      saved = false;
    });
    await saveChain.current;
    if (saved) scheduleSyncDebounced();
  }, []);

  const settleIfNeeded = useCallback(
    async (dayISO: string, rate: number, opts?: { skip?: boolean }) => {
      if (!readyRef.current) return;
      await persistFrom((current) => {
        if (current.streak.lastSettledDayISO === dayISO) return current;
        const result = settleStreak(current.streak, dayISO, rate, opts);

        let xp = current.xp;
        let bond = current.bond;
        let lastReaction = current.lastReaction;
        const stickers = [...current.stickers];
        const prevLevel = levelFromXp(xp);

        if (result.didIncrement) {
          xp = applyXp(xp, XP_DAY_STREAK);
          bond = applyBond(bond, 2);
          lastReaction = reactionFor('streak');
        }
        for (const milestone of result.newMilestones) {
          xp = applyXp(xp, XP_MILESTONES[milestone] ?? 0);
          bond = applyBond(bond, 3);
          const sticker = STICKER_BY_MILESTONE[milestone];
          if (sticker && !stickers.includes(sticker)) stickers.push(sticker);
        }
        if (levelFromXp(xp) > prevLevel) lastReaction = reactionFor('levelup');

        return {
          ...current,
          xp,
          bond,
          stickers,
          lastReaction,
          streak: result.state,
        };
      });
    },
    [persistFrom],
  );

  const applyCheckin = useCallback(
    async (scheduleId: string, dayISO: string, completed: boolean) => {
      if (!readyRef.current) return;
      await persistFrom((current) => {
        const key = awardKey(dayISO, scheduleId);
        const awarded = new Set(current.awardedCheckins);
        let xp = current.xp;
        let bond = current.bond;
        let lastReaction = current.lastReaction;
        const prevLevel = levelFromXp(xp);

        if (completed) {
          if (awarded.has(key)) return current;
          awarded.add(key);
          xp = applyXp(xp, XP_CHECKIN);
          bond = applyBond(bond, 1);
          lastReaction = reactionFor('checkin');
        } else {
          if (!awarded.has(key)) return current;
          awarded.delete(key);
          xp = applyXp(xp, -XP_CHECKIN);
          lastReaction = reactionFor('undo');
        }
        if (levelFromXp(xp) > prevLevel) lastReaction = reactionFor('levelup');

        return {
          ...current,
          xp,
          bond,
          lastReaction,
          awardedCheckins: [...awarded],
        };
      });
    },
    [persistFrom],
  );

  const applyReward = useCallback(
    async (delta: { xp?: number; points?: number; bond?: number; reaction?: string }) => {
      if (!readyRef.current) return false;
      let applied = false;
      await persistFrom((current) => {
        const pointsDelta = delta.points ?? 0;
        if (pointsDelta < 0 && current.points + pointsDelta < 0) return current;
        applied = true;
        const prevLevel = levelFromXp(current.xp);
        const xp = applyXp(current.xp, delta.xp ?? 0);
        const points = Math.max(0, current.points + pointsDelta);
        const bond = applyBond(current.bond, delta.bond ?? 0);
        let lastReaction = delta.reaction !== undefined ? delta.reaction : current.lastReaction;
        if (levelFromXp(xp) > prevLevel) lastReaction = reactionFor('levelup');
        return { ...current, xp, points, bond, lastReaction };
      });
      return applied;
    },
    [persistFrom],
  );

  const applyDemoBoost = useCallback(async () => {
    if (!readyRef.current) return;
    await persistFrom((current) => {
      const xp = Math.max(current.xp, 2500); // Lv9 floor (quests + friends)
      const points = Math.max(current.points, 200);
      return {
        ...current,
        xp,
        points,
        lastReaction: reactionFor('levelup'),
      };
    });
  }, [persistFrom]);

  const setDisplayName = useCallback(
    async (name: string) => {
      if (!readyRef.current) return;
      const cleaned = name.trim().slice(0, 20) || '친구';
      await persistFrom((current) => ({ ...current, displayName: cleaned }));
    },
    [persistFrom],
  );

  // Boot: settle each unsettled day from the day after lastSettled through yesterday.
  // didBootSettle runs this once per mount so profile updates cannot re-enter the walk.
  useEffect(() => {
    if (!ready || !scheduleReady || didBootSettle.current) return;
    didBootSettle.current = true;

    const lastSettled = profile.streak.lastSettledDayISO;
    const scheduleItems = items;

    (async () => {
      const today = localDayISO();
      const yesterday = addDaysISO(today, -1);
      let cursor = lastSettled ? addDaysISO(lastSettled, 1) : null;

      if (!cursor) {
        const { rate, total } = todayProgress(scheduleItems, yesterday);
        if (total > 0) await settleIfNeeded(yesterday, rate);
        return;
      }

      while (cursor <= yesterday) {
        const { rate, total } = todayProgress(scheduleItems, cursor);
        if (total === 0) await settleIfNeeded(cursor, rate, { skip: true });
        else await settleIfNeeded(cursor, rate);
        cursor = addDaysISO(cursor, 1);
      }
    })();
    // Snapshots are the loaded profile and items. Later days go through persistFrom.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scheduleReady]);

  const todayISO = localDayISO();
  const condition = conditionFromRate(todayProgress(items, todayISO).rate);
  const level = levelFromXp(profile.xp);
  const xpProgress = xpToNextLevel(profile.xp);

  const value = useMemo(
    () => ({
      profile,
      ready,
      level,
      xpProgress,
      condition,
      applyCheckin,
      settleIfNeeded,
      applyReward,
      applyDemoBoost,
      setDisplayName,
    }),
    [
      profile,
      ready,
      level,
      xpProgress,
      condition,
      applyCheckin,
      settleIfNeeded,
      applyReward,
      applyDemoBoost,
      setDisplayName,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress requires ProgressProvider');
  return ctx;
}
