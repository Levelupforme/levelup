import { useEffect, useRef } from 'react';

import { rescheduleUpcomingReminders } from '../notifications/scheduleNotifications';
import { useSchedule } from './ScheduleContext';

/** Schedule local reminders once schedules have hydrated. Later edits go through ScheduleProvider. */
export function NotificationBootstrap() {
  const { ready, items } = useSchedule();
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    void rescheduleUpcomingReminders(items);
  }, [ready, items]);

  return null;
}
