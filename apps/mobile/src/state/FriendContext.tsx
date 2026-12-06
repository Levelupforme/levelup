import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { apiFetch } from '../api/client';
import { getOrCreateDeviceId, getUserId } from '../api/deviceAuth';
import { registerSyncApplier } from '../api/syncApply';
import { scheduleSyncDebounced } from '../api/syncBus';
import {
  buildPublicProfile,
  friendCodeFromId,
  isValidFriendCode,
  normalizeFriendCode,
  type PublicFriendProfile,
} from '../domain/friendCode';
import { levelFromXp } from '../domain/xp';
import {
  createAsyncFriendRepository,
  createEmptyFriendState,
  type FriendState,
} from '../storage/friendStore';
import { useProgress } from './ProgressContext';

type ActionResult = { ok: boolean; reason?: string; profile?: PublicFriendProfile };

type FriendContextValue = {
  ready: boolean;
  state: FriendState;
  myCode: string;
  myPublic: PublicFriendProfile;
  addFriendByCode: (code: string) => Promise<ActionResult>;
  removeFriend: (code: string) => Promise<void>;
  publishMyProfile: () => Promise<void>;
};

const FriendContext = createContext<FriendContextValue | null>(null);
const repo = createAsyncFriendRepository();

export function FriendProvider({ children }: { children: ReactNode }) {
  const { profile, ready: progressReady } = useProgress();
  const [state, setState] = useState<FriendState>(createEmptyFriendState);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState('local');
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());

  useEffect(() => {
    return registerSyncApplier('friends', (data) => {
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setState(data as FriendState);
      }
    });
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setState(await repo.load());
        setUserId((await getUserId()) ?? (await getOrCreateDeviceId()));
      } catch {
        setState(createEmptyFriendState());
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: FriendState) => FriendState) => {
    const next = await new Promise<FriendState>((resolve) => {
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

  const myPublic = useMemo(
    () =>
      buildPublicProfile({
        userId,
        level: levelFromXp(profile.xp),
        stickers: profile.stickers,
        displayName: profile.displayName || '나',
      }),
    [profile.displayName, profile.stickers, profile.xp, userId],
  );
  const myCode = myPublic.code || friendCodeFromId(userId);

  const publishMyProfile = useCallback(async () => {
    if (!progressReady) return;
    try {
      await apiFetch('/v1/public/me', {
        method: 'PUT',
        body: JSON.stringify(myPublic),
      });
    } catch {
      // offline ok
    }
  }, [myPublic, progressReady]);

  useEffect(() => {
    if (ready && progressReady) void publishMyProfile();
  }, [ready, progressReady, publishMyProfile]);

  const addFriendByCode = useCallback(
    async (raw: string): Promise<ActionResult> => {
      const code = normalizeFriendCode(raw);
      if (!isValidFriendCode(code)) return { ok: false, reason: 'invalid' };
      if (code === myCode) return { ok: false, reason: 'self' };
      if (state.friends.some((f) => f.code === code)) return { ok: false, reason: 'exists' };

      let profileRemote: PublicFriendProfile | null = null;
      try {
        const res = await apiFetch(`/v1/public/${code}`);
        if (res.ok) {
          profileRemote = (await res.json()) as PublicFriendProfile;
        }
      } catch {
        profileRemote = null;
      }

      const nextProfile: PublicFriendProfile = profileRemote ?? {
        code,
        displayName: `친구 ${code.slice(0, 4)}`,
        level: 1,
        stickers: [],
        skinId: 'default',
      };

      await persistFrom((prev) => ({
        friends: [...prev.friends.filter((f) => f.code !== code), nextProfile],
      }));
      return { ok: true, profile: nextProfile };
    },
    [myCode, persistFrom, state.friends],
  );

  const removeFriend = useCallback(
    async (code: string) => {
      await persistFrom((prev) => ({
        friends: prev.friends.filter((f) => f.code !== code),
      }));
    },
    [persistFrom],
  );

  const value = useMemo(
    () => ({
      ready,
      state,
      myCode,
      myPublic,
      addFriendByCode,
      removeFriend,
      publishMyProfile,
    }),
    [ready, state, myCode, myPublic, addFriendByCode, removeFriend, publishMyProfile],
  );

  return <FriendContext.Provider value={value}>{children}</FriendContext.Provider>;
}

export function useFriends() {
  const ctx = useContext(FriendContext);
  if (!ctx) throw new Error('useFriends outside FriendProvider');
  return ctx;
}
