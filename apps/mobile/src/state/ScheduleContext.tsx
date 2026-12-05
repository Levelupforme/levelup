import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { registerSyncApplier } from '../api/syncApply';
import { scheduleSyncDebounced } from '../api/syncBus';
import { CreateScheduleInput, ScheduleItem, createScheduleItem, toggleComplete } from '../domain/schedule';
import { todayProgress } from '../domain/progress';
import { rescheduleUpcomingReminders } from '../notifications/scheduleNotifications';
import { createAsyncScheduleRepository } from '../storage/scheduleStore';

type ScheduleContextValue = {
  items: ScheduleItem[];
  dayISO: string;
  setDayISO: (day: string) => void;
  add: (input: CreateScheduleInput) => Promise<void>;
  toggle: (id: string) => Promise<ScheduleItem | undefined>;
  progress: ReturnType<typeof todayProgress>;
  ready: boolean;
};

const ScheduleContext = createContext<ScheduleContextValue | null>(null);
const repo = createAsyncScheduleRepository();

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localISOAt(dayISO: string, hour: number, minute: number): string {
  const [year, month, day] = dayISO.split('-').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

function sampleDayItems(dayISO: string): ScheduleItem[] {
  return [
    createScheduleItem({
      title: 'Gym',
      kind: 'event',
      category: 'personal',
      startsAt: localISOAt(dayISO, 7, 0),
      endsAt: localISOAt(dayISO, 8, 0),
    }),
    createScheduleItem({
      title: 'Breakfast',
      kind: 'event',
      category: 'personal',
      startsAt: localISOAt(dayISO, 8, 30),
      endsAt: localISOAt(dayISO, 9, 0),
    }),
    createScheduleItem({
      title: 'Meeting notes',
      kind: 'task',
      category: 'work',
      startsAt: localISOAt(dayISO, 14, 0),
      endsAt: localISOAt(dayISO, 15, 0),
    }),
  ];
}

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [dayISO, setDayISO] = useState(localDayISO);
  const [ready, setReady] = useState(false);
  const saveChain = useRef<Promise<void | undefined>>(Promise.resolve());

  useEffect(() => {
    return registerSyncApplier('schedules', (data) => {
      if (!Array.isArray(data)) return;
      const next = data as ScheduleItem[];
      setItems(next);
      void rescheduleUpcomingReminders(next);
    });
  }, []);

  useEffect(() => {
    (async () => {
      let nextItems: ScheduleItem[] = [];
      try {
        const loaded = await repo.load();
        if (loaded.length === 0) {
          nextItems = sampleDayItems(localDayISO());
          await repo.save(nextItems);
        } else {
          nextItems = loaded;
        }
        setItems(nextItems);
      } catch {
        nextItems = [];
        setItems([]);
      } finally {
        setReady(true);
        void rescheduleUpcomingReminders(nextItems);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: ScheduleItem[]) => ScheduleItem[]) => {
    const next = await new Promise<ScheduleItem[]>((resolve) => {
      setItems((prev) => {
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
    void rescheduleUpcomingReminders(next);
    return next;
  }, []);

  const add = useCallback(
    async (input: CreateScheduleInput) => {
      const item = createScheduleItem(input);
      await persistFrom((prev) => [...prev, item]);
    },
    [persistFrom],
  );

  const toggle = useCallback(
    async (id: string) => {
      const next = await persistFrom((prev) => prev.map((item) => (item.id === id ? toggleComplete(item) : item)));
      return next.find((item) => item.id === id);
    },
    [persistFrom],
  );

  const progress = useMemo(() => todayProgress(items, dayISO), [items, dayISO]);
  const value = useMemo(
    () => ({ items, dayISO, setDayISO, add, toggle, progress, ready }),
    [items, dayISO, add, toggle, progress, ready],
  );

  return <ScheduleContext.Provider value={value}>{children}</ScheduleContext.Provider>;
}

export function useSchedule() {
  const ctx = useContext(ScheduleContext);
  if (!ctx) throw new Error('useSchedule requires ScheduleProvider');
  return ctx;
}
