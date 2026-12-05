import * as Notifications from 'expo-notifications';
import type { ScheduleItem } from '../domain/schedule';
import { upcomingReminderDrafts } from './reminderPlan';

let handlerReady = false;
let queue: Promise<void> = Promise.resolve();

function ensureHandler() {
  if (handlerReady) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  handlerReady = true;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

async function applyReminders(items: ScheduleItem[], now: Date): Promise<void> {
  try {
    ensureHandler();
    const ok = await ensureNotificationPermission();
    if (!ok) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const draft of upcomingReminderDrafts(items, now)) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: draft.title,
          body: draft.body,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: draft.triggerAt,
        },
      });
    }
  } catch {
    // Web has no native scheduler. Permission or module failures stay silent.
  }
}

export function rescheduleUpcomingReminders(items: ScheduleItem[], now = new Date()): Promise<void> {
  const job = queue.then(() => applyReminders(items, now));
  queue = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}
