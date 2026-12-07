import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  createAsyncPrivacyRepository,
  defaultPrivacyState,
  type PrivacyState,
  type SavedPlace,
} from '../storage/privacyStore';

type PrivacyContextValue = {
  ready: boolean;
  sensitiveEnabled: boolean;
  places: SavedPlace[];
  setSensitiveEnabled: (enabled: boolean) => Promise<void>;
  upsertPlace: (place: Omit<SavedPlace, 'id'> & { id?: string }) => Promise<void>;
  removePlace: (id: string) => Promise<void>;
};

const PrivacyContext = createContext<PrivacyContextValue | null>(null);
const repo = createAsyncPrivacyRepository();

function newPlaceId(): string {
  return `plc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PrivacyState>(defaultPrivacyState);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());
  readyRef.current = ready;

  useEffect(() => {
    (async () => {
      try {
        setState(await repo.load());
      } catch {
        setState(defaultPrivacyState());
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: PrivacyState) => PrivacyState) => {
    const next = await new Promise<PrivacyState>((resolve) => {
      setState((prev) => {
        const updated = updater(prev);
        resolve(updated);
        return updated;
      });
    });
    saveChain.current = saveChain.current.then(() => repo.save(next)).catch(() => undefined);
    await saveChain.current;
  }, []);

  const setSensitiveEnabled = useCallback(
    async (enabled: boolean) => {
      if (!readyRef.current) return;
      await persistFrom((current) => ({ ...current, sensitiveEnabled: enabled }));
    },
    [persistFrom],
  );

  const upsertPlace = useCallback(
    async (place: Omit<SavedPlace, 'id'> & { id?: string }) => {
      if (!readyRef.current) return;
      await persistFrom((current) => {
        if (place.id) {
          const exists = current.places.some((item) => item.id === place.id);
          if (exists) {
            return {
              ...current,
              places: current.places.map((item) =>
                item.id === place.id
                  ? { id: place.id, label: place.label, name: place.name, address: place.address }
                  : item,
              ),
            };
          }
          return {
            ...current,
            places: [
              ...current.places,
              { id: place.id, label: place.label, name: place.name, address: place.address },
            ],
          };
        }
        return {
          ...current,
          places: [
            ...current.places,
            { id: newPlaceId(), label: place.label, name: place.name, address: place.address },
          ],
        };
      });
    },
    [persistFrom],
  );

  const removePlace = useCallback(
    async (id: string) => {
      if (!readyRef.current) return;
      await persistFrom((current) => ({
        ...current,
        places: current.places.filter((item) => item.id !== id),
      }));
    },
    [persistFrom],
  );

  const value = useMemo(
    () => ({
      ready,
      sensitiveEnabled: state.sensitiveEnabled,
      places: state.places,
      setSensitiveEnabled,
      upsertPlace,
      removePlace,
    }),
    [ready, state.sensitiveEnabled, state.places, setSensitiveEnabled, upsertPlace, removePlace],
  );

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error('usePrivacy requires PrivacyProvider');
  return ctx;
}
