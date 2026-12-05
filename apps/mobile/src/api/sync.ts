import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ScheduleItem } from '../domain/schedule';
import {
  createAsyncProgressRepository,
  createEmptyProfile,
  type ProgressProfile,
} from '../storage/progressStore';
import {
  createAsyncFriendRepository,
  createEmptyFriendState,
  type FriendState,
} from '../storage/friendStore';
import {
  createAsyncQuestRepository,
  createEmptyQuestState,
  type QuestState,
} from '../storage/questStore';
import {
  createAsyncReviewRepository,
  createEmptyReviewState,
  type ReviewState,
} from '../storage/reviewStore';
import { createAsyncScheduleRepository } from '../storage/scheduleStore';
import { apiFetch } from './client';
import { clearToken } from './deviceAuth';
import { applySyncedDocument } from './syncApply';
import { decideSyncAction, localDocumentHasData, syncMetaKey, type SyncKind } from './syncPlan';

type SyncHandlers<T> = {
  loadLocal: () => Promise<T>;
  saveLocal: (data: T) => Promise<void>;
  getLocalUpdatedAt: () => Promise<string | null>;
  setLocalUpdatedAt: (iso: string) => Promise<void>;
};

type ServerDoc = {
  data: unknown;
  updatedAt: string | null;
};

const scheduleRepo = createAsyncScheduleRepository();
const progressRepo = createAsyncProgressRepository();
const reviewRepo = createAsyncReviewRepository();
const questRepo = createAsyncQuestRepository();
const friendRepo = createAsyncFriendRepository();

const KINDS: SyncKind[] = ['schedules', 'progress', 'reviews', 'quests', 'friends'];

function coercePulled(
  kind: SyncKind,
  data: unknown,
): ScheduleItem[] | ProgressProfile | ReviewState | QuestState | FriendState {
  if (kind === 'schedules') {
    if (data == null) return [];
    if (!Array.isArray(data)) throw new Error('sync schedules: expected array');
    return data as ScheduleItem[];
  }
  if (data == null) {
    if (kind === 'progress') return createEmptyProfile();
    if (kind === 'quests') return createEmptyQuestState();
    if (kind === 'friends') return createEmptyFriendState();
    return createEmptyReviewState('seed_default');
  }
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error(`sync ${kind}: expected object`);
  return data as ProgressProfile | ReviewState | QuestState | FriendState;
}

async function readServer(kind: SyncKind): Promise<ServerDoc> {
  const res = await apiFetch(`/v1/${kind}`);
  if (res.status === 404) return { data: null, updatedAt: null };
  if (res.status === 401) {
    await clearToken();
    throw new Error(`sync get ${kind} unauthorized`);
  }
  if (!res.ok) throw new Error(`sync get ${kind} failed (${res.status})`);
  const body = (await res.json()) as { data?: unknown; updatedAt?: string | null };
  return { data: body.data ?? null, updatedAt: body.updatedAt ?? null };
}

export async function syncDocument<T>(kind: SyncKind, handlers: SyncHandlers<T>): Promise<void> {
  const localUpdatedAt = await handlers.getLocalUpdatedAt();
  const local = await handlers.loadLocal();
  const server = await readServer(kind);
  const action = decideSyncAction({
    serverUpdatedAt: server.updatedAt,
    localUpdatedAt,
    localHasData: localDocumentHasData(kind, local, localUpdatedAt),
  });

  if (action === 'pull') {
    await handlers.saveLocal(coercePulled(kind, server.data) as T);
    const parsed = await handlers.loadLocal();
    if (server.updatedAt) await handlers.setLocalUpdatedAt(server.updatedAt);
    applySyncedDocument(kind, parsed);
    return;
  }

  if (action === 'skip') return;

  const res = await apiFetch(`/v1/${kind}`, {
    method: 'PUT',
    body: JSON.stringify({
      data: local,
      clientUpdatedAt: localUpdatedAt ?? new Date().toISOString(),
    }),
  });
  if (res.status === 401) {
    await clearToken();
    throw new Error(`sync put ${kind} unauthorized`);
  }
  if (!res.ok) throw new Error(`sync put ${kind} failed (${res.status})`);
  const body = (await res.json()) as { updatedAt?: string | null };
  if (body.updatedAt) await handlers.setLocalUpdatedAt(body.updatedAt);
}

function handlersFor(
  kind: SyncKind,
): SyncHandlers<ScheduleItem[] | ProgressProfile | ReviewState | QuestState | FriendState> {
  const getLocalUpdatedAt = () => AsyncStorage.getItem(syncMetaKey(kind));
  const setLocalUpdatedAt = (iso: string) => AsyncStorage.setItem(syncMetaKey(kind), iso);
  if (kind === 'schedules') {
    return {
      loadLocal: () => scheduleRepo.load(),
      saveLocal: (data) => scheduleRepo.save(data as ScheduleItem[]),
      getLocalUpdatedAt,
      setLocalUpdatedAt,
    };
  }
  if (kind === 'progress') {
    return {
      loadLocal: () => progressRepo.load(),
      saveLocal: (data) => progressRepo.save(data as ProgressProfile),
      getLocalUpdatedAt,
      setLocalUpdatedAt,
    };
  }
  if (kind === 'quests') {
    return {
      loadLocal: () => questRepo.load(),
      saveLocal: (data) => questRepo.save(data as QuestState),
      getLocalUpdatedAt,
      setLocalUpdatedAt,
    };
  }
  if (kind === 'friends') {
    return {
      loadLocal: () => friendRepo.load(),
      saveLocal: (data) => friendRepo.save(data as FriendState),
      getLocalUpdatedAt,
      setLocalUpdatedAt,
    };
  }
  return {
    loadLocal: () => reviewRepo.load(),
    saveLocal: (data) => reviewRepo.save(data as ReviewState),
    getLocalUpdatedAt,
    setLocalUpdatedAt,
  };
}

async function reconcileAll(): Promise<void> {
  for (const kind of KINDS) {
    try {
      await syncDocument(kind, handlersFor(kind));
    } catch (error) {
      console.warn(`[sync] ${kind} failed`, error);
    }
  }
}

let queue: Promise<void> = Promise.resolve();

/** Pull a document when the server is newer; otherwise push local data. Failures are logged, not thrown. */
export function syncAll(): Promise<void> {
  const run = queue.then(reconcileAll, reconcileAll);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function syncPullAll(): Promise<void> {
  return syncAll();
}

export function syncPushAll(): Promise<void> {
  return syncAll();
}
