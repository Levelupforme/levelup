import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { getOrCreateDeviceId, getUserId } from '../api/deviceAuth';
import { registerSyncApplier } from '../api/syncApply';
import { scheduleSyncDebounced } from '../api/syncBus';
import { dwellSatisfied, type GeoSample } from '../domain/gpsDwell';
import {
  QUEST_CREATE_FEE,
  QUEST_DEFAULT_STAKE,
  QUEST_MAX_DAYS,
  QUEST_MIN_DAYS,
  canCreateQuest,
  canJoinQuest,
  createQuestDraft,
  isQuestActive,
  joinQuest,
  recordWeekHit,
  type CreateQuestInput,
  type Quest,
  type QuestKind,
  type QuestPlace,
} from '../domain/quest';
import { settleQuest } from '../domain/settlement';
import {
  createAsyncQuestRepository,
  createEmptyQuestState,
  type QuestState,
} from '../storage/questStore';
import { useProgress } from './ProgressContext';
import { useSchedule } from './ScheduleContext';

type ActionResult = { ok: boolean; reason?: string; quest?: Quest };

type QuestContextValue = {
  ready: boolean;
  state: QuestState;
  userId: string | null;
  createQuest: (input: {
    title: string;
    kind: QuestKind;
    startDayISO: string;
    endDayISO: string;
    timesPerWeek: number;
    place?: QuestPlace;
    scheduleTitleHint?: string;
  }) => Promise<ActionResult>;
  joinExisting: (questId: string, stake?: number) => Promise<ActionResult>;
  recordHit: (questId: string, dayISO: string) => Promise<ActionResult>;
  verifyPlaceDwell: (questId: string, samples: GeoSample[], dayISO: string) => Promise<ActionResult>;
  settleDue: (nowDayISO: string) => Promise<void>;
};

const QuestContext = createContext<QuestContextValue | null>(null);
const repo = createAsyncQuestRepository();

function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function daySpan(startDayISO: string, endDayISO: string): number {
  const [ys, ms, ds] = startDayISO.split('-').map(Number);
  const [ye, me, de] = endDayISO.split('-').map(Number);
  const a = Date.UTC(ys, ms - 1, ds);
  const b = Date.UTC(ye, me - 1, de);
  return Math.floor((b - a) / 86_400_000) + 1;
}

function dayKeyFromInstant(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function QuestProvider({ children }: { children: ReactNode }) {
  const { ready: progressReady, level, profile, applyReward } = useProgress();
  const { items } = useSchedule();
  const [state, setState] = useState<QuestState>(createEmptyQuestState);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const readyRef = useRef(false);
  const stateRef = useRef(state);
  const bridgedCheckins = useRef(new Set<string>());
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());
  const actionChain = useRef<Promise<unknown>>(Promise.resolve());
  readyRef.current = ready;
  stateRef.current = state;

  useEffect(() => {
    return registerSyncApplier('quests', (data) => {
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setState(data as QuestState);
      }
    });
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setState(await repo.load());
        const uid = (await getUserId()) ?? (await getOrCreateDeviceId());
        setUserId(uid);
      } catch {
        setState(createEmptyQuestState());
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: QuestState) => QuestState) => {
    const next = await new Promise<QuestState>((resolve) => {
      setState((prev) => {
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

  const createQuest = useCallback(
    async (input: {
      title: string;
      kind: QuestKind;
      startDayISO: string;
      endDayISO: string;
      timesPerWeek: number;
      place?: QuestPlace;
      scheduleTitleHint?: string;
    }): Promise<ActionResult> => {
      const run = actionChain.current.then(async (): Promise<ActionResult> => {
        if (!readyRef.current || !progressReady) return { ok: false, reason: 'not-ready' };
        const uid = userId ?? (await getUserId()) ?? (await getOrCreateDeviceId());
        setUserId(uid);
        const owned = stateRef.current.quests.filter((q) => q.ownerId === uid && isQuestActive(q)).length;
        if (!canCreateQuest(level, owned)) return { ok: false, reason: 'level-or-cap' };
        const days = daySpan(input.startDayISO, input.endDayISO);
        if (days < QUEST_MIN_DAYS || days > QUEST_MAX_DAYS) return { ok: false, reason: 'duration' };
        if (input.kind === 'place' && !input.place) return { ok: false, reason: 'place-required' };
        if (profile.points < QUEST_CREATE_FEE + QUEST_DEFAULT_STAKE) {
          return { ok: false, reason: 'points' };
        }
        const paid = await applyReward({ points: -(QUEST_CREATE_FEE + QUEST_DEFAULT_STAKE) });
        if (!paid) return { ok: false, reason: 'points' };
        const draftInput: CreateQuestInput = {
          id: newId(),
          title: input.title.trim() || '퀘스트',
          kind: input.kind,
          ownerId: uid,
          startDayISO: input.startDayISO,
          endDayISO: input.endDayISO,
          timesPerWeek: input.timesPerWeek,
          createdAt: new Date().toISOString(),
          place: input.place,
          scheduleTitleHint: input.scheduleTitleHint,
        };
        const quest = createQuestDraft(draftInput);
        await persistFrom((prev) => ({ quests: [...prev.quests, quest] }));
        return { ok: true, quest };
      });
      actionChain.current = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    [applyReward, level, persistFrom, profile.points, progressReady, userId],
  );

  const joinExisting = useCallback(
    async (questId: string, stake = QUEST_DEFAULT_STAKE): Promise<ActionResult> => {
      const run = actionChain.current.then(async (): Promise<ActionResult> => {
        if (!readyRef.current || !progressReady) return { ok: false, reason: 'not-ready' };
        const uid = userId ?? (await getUserId()) ?? (await getOrCreateDeviceId());
        setUserId(uid);
        const quest = stateRef.current.quests.find((q) => q.id === questId);
        if (!quest) return { ok: false, reason: 'missing' };
        if (quest.participants.some((p) => p.userId === uid)) return { ok: true, quest };
        const joinedActive = stateRef.current.quests.filter(
          (q) => isQuestActive(q) && q.participants.some((p) => p.userId === uid),
        ).length;
        if (!canJoinQuest(level, joinedActive)) return { ok: false, reason: 'level-or-cap' };
        if (profile.points < stake) return { ok: false, reason: 'points' };
        const paid = await applyReward({ points: -stake });
        if (!paid) return { ok: false, reason: 'points' };
        const next = joinQuest(quest, uid, new Date().toISOString(), stake);
        if (!next) return { ok: false, reason: 'closed' };
        await persistFrom((prev) => ({
          quests: prev.quests.map((q) => (q.id === questId ? next : q)),
        }));
        return { ok: true, quest: next };
      });
      actionChain.current = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    [applyReward, level, persistFrom, profile.points, progressReady, userId],
  );

  const recordHit = useCallback(
    async (questId: string, dayISO: string): Promise<ActionResult> => {
      const run = actionChain.current.then(async (): Promise<ActionResult> => {
        if (!readyRef.current) return { ok: false, reason: 'not-ready' };
        const uid = userId ?? (await getUserId()) ?? (await getOrCreateDeviceId());
        const quest = stateRef.current.quests.find((q) => q.id === questId);
        if (!quest || !isQuestActive(quest)) return { ok: false, reason: 'closed' };
        if (!quest.participants.some((p) => p.userId === uid)) return { ok: false, reason: 'not-joined' };
        const next = recordWeekHit(quest, uid, dayISO);
        await persistFrom((prev) => ({
          quests: prev.quests.map((q) => (q.id === questId ? next : q)),
        }));
        return { ok: true, quest: next };
      });
      actionChain.current = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    [persistFrom, userId],
  );

  const verifyPlaceDwell = useCallback(
    async (questId: string, samples: GeoSample[], dayISO: string): Promise<ActionResult> => {
      const quest = stateRef.current.quests.find((q) => q.id === questId);
      if (!quest?.place) return { ok: false, reason: 'not-place' };
      if (!dwellSatisfied(samples, quest.place)) return { ok: false, reason: 'dwell' };
      return recordHit(questId, dayISO);
    },
    [recordHit],
  );

  useEffect(() => {
    if (!ready || !userId) return;
    for (const item of items) {
      if (item.status !== 'completed') continue;
      const bridgeKey = `${item.id}:${item.status}`;
      if (bridgedCheckins.current.has(bridgeKey)) continue;
      bridgedCheckins.current.add(bridgeKey);
      const dayISO = dayKeyFromInstant(item.startsAt);
      const title = item.title.trim().toLowerCase();
      for (const quest of stateRef.current.quests) {
        if (quest.kind !== 'checklist' || !isQuestActive(quest)) continue;
        if (!quest.participants.some((p) => p.userId === userId)) continue;
        const hint = (quest.scheduleTitleHint ?? quest.title).trim().toLowerCase();
        if (!hint || (!title.includes(hint) && !hint.includes(title))) continue;
        void recordHit(quest.id, dayISO);
      }
    }
  }, [items, ready, recordHit, userId]);

  const settleDue = useCallback(
    async (nowDayISO: string) => {
      if (!readyRef.current) return;
      const due = stateRef.current.quests.filter(
        (q) => isQuestActive(q) && q.endDayISO < nowDayISO,
      );
      for (const quest of due) {
        const { quest: settled, payouts } = settleQuest(quest, new Date().toISOString());
        await persistFrom((prev) => ({
          quests: prev.quests.map((q) => (q.id === quest.id ? settled : q)),
        }));
        const uid = userId ?? (await getUserId());
        if (uid && payouts[uid]) {
          await applyReward({ points: payouts[uid] });
        }
      }
    },
    [applyReward, persistFrom, userId],
  );

  const value = useMemo(
    () => ({
      ready,
      state,
      userId,
      createQuest,
      joinExisting,
      recordHit,
      verifyPlaceDwell,
      settleDue,
    }),
    [ready, state, userId, createQuest, joinExisting, recordHit, verifyPlaceDwell, settleDue],
  );

  return <QuestContext.Provider value={value}>{children}</QuestContext.Provider>;
}

export function useQuest() {
  const ctx = useContext(QuestContext);
  if (!ctx) throw new Error('useQuest outside QuestProvider');
  return ctx;
}
