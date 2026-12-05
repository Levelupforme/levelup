import { useEffect, useRef } from 'react';

import { syncAll } from '../api/sync';
import { useProgress } from './ProgressContext';
import { useReview } from './ReviewContext';
import { useSchedule } from './ScheduleContext';

/** Fire-and-forget reconcile once schedules, progress, and reviews have hydrated. */
export function SyncBootstrap() {
  const { ready: scheduleReady } = useSchedule();
  const { ready: progressReady } = useProgress();
  const { ready: reviewReady } = useReview();
  const started = useRef(false);

  useEffect(() => {
    if (!scheduleReady || !progressReady || !reviewReady || started.current) return;
    started.current = true;
    void syncAll();
  }, [scheduleReady, progressReady, reviewReady]);

  return null;
}
