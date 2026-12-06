import { useEffect, useRef } from 'react';

import { apiFetch } from '../api/client';
import { registerPushTokenWithApi } from '../notifications/remotePush';
import { rescheduleUpcomingReminders } from '../notifications/scheduleNotifications';
import { useSchedule } from './ScheduleContext';

/** Schedule local reminders once schedules have hydrated. Later edits go through ScheduleProvider. */
export function NotificationBootstrap() {
  const { ready, items } = useSchedule();
  const started = useRef(false);
  const pushStarted = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    void rescheduleUpcomingReminders(items);
  }, [ready, items]);

  useEffect(() => {
    if (!ready || pushStarted.current) return;
    pushStarted.current = true;
    void registerPushTokenWithApi((payload) =>
      apiFetch('/v1/push/register', { method: 'POST', body: JSON.stringify(payload) }),
    );
  }, [ready]);

  return null;
}
