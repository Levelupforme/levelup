import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CreateScheduleInput, ScheduleItem, createScheduleItem, toggleComplete } from '../domain/schedule';
import { todayProgress } from '../domain/progress';
import { createAsyncScheduleRepository } from '../storage/scheduleStore';

type ScheduleContextValue = {
  items: ScheduleItem[];
  dayISO: string;
  setDayISO: (day: string) => void;
  add: (input: CreateScheduleInput) => Promise<void>;
  toggle: (id: string) => Promise<void>;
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

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [dayISO, setDayISO] = useState(localDayISO);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    repo.load().then((loaded) => {
      setItems(loaded);
      setReady(true);
    });
  }, []);

  const persist = useCallback(async (next: ScheduleItem[]) => {
    setItems(next);
    await repo.save(next);
  }, []);

  const add = useCallback(async (input: CreateScheduleInput) => {
    const item = createScheduleItem(input);
    await persist([...items, item]);
  }, [items, persist]);

  const toggle = useCallback(async (id: string) => {
    await persist(items.map((item) => (item.id === id ? toggleComplete(item) : item)));
  }, [items, persist]);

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
