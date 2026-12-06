import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { ensureNotificationPermission } from './scheduleNotifications';

export type PushRegisterPayload = {
  token: string;
  platform: 'ios' | 'android' | 'web' | 'unknown';
};

export function platformForPush(): PushRegisterPayload['platform'] {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  if (Platform.OS === 'web') return 'web';
  return 'unknown';
}

/** Obtain Expo push token when permission is granted. Returns null on web/simulator failure. */
export async function obtainExpoPushToken(): Promise<PushRegisterPayload | null> {
  try {
    const ok = await ensureNotificationPermission();
    if (!ok) return null;
    const result = await Notifications.getExpoPushTokenAsync();
    const token = result.data?.trim();
    if (!token || token.length < 8) return null;
    return { token, platform: platformForPush() };
  } catch {
    return null;
  }
}

export async function registerPushTokenWithApi(
  request: (payload: PushRegisterPayload) => Promise<Response>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const payload = await obtainExpoPushToken();
  if (!payload) return { ok: false, message: '푸시 토큰을 받지 못했어요.' };
  try {
    const res = await request(payload);
    if (!res.ok) return { ok: false, message: '푸시 등록에 실패했어요.' };
    return { ok: true };
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
}
