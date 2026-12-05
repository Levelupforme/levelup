import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { API_URL } from './config';

const DEVICE_KEY = 'levelup.deviceId';
const TOKEN_KEY = 'levelup.apiToken';
const USER_KEY = 'levelup.userId';

async function readSecret(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return AsyncStorage.getItem(key);
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return AsyncStorage.getItem(key);
  }
}

async function writeSecret(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function deleteSecret(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    await AsyncStorage.removeItem(key);
  }
}

function createUuid(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function platformDeviceId(): Promise<string | null> {
  try {
    if (Platform.OS === 'android') {
      const androidId = Application.getAndroidId();
      return androidId.length >= 3 ? androidId : null;
    }
    if (Platform.OS === 'ios') {
      const vendorId = await Application.getIosIdForVendorAsync();
      return vendorId && vendorId.length >= 3 ? vendorId : null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await readSecret(DEVICE_KEY);
  if (existing && existing.length >= 3) return existing;
  const deviceId = (await platformDeviceId()) ?? createUuid();
  await writeSecret(DEVICE_KEY, deviceId);
  return deviceId;
}

export async function getToken(): Promise<string | null> {
  return readSecret(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await writeSecret(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await deleteSecret(TOKEN_KEY);
}

export async function getUserId(): Promise<string | null> {
  return readSecret(USER_KEY);
}

async function setUserId(userId: string): Promise<void> {
  await writeSecret(USER_KEY, userId);
}

let inflight: Promise<void> | null = null;

async function authenticate(): Promise<void> {
  const existing = await getToken();
  if (existing) return;
  const deviceId = await getOrCreateDeviceId();
  const res = await fetch(`${API_URL}/v1/auth/device`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId }),
  });
  if (!res.ok) throw new Error(`device auth failed (${res.status})`);
  const body = (await res.json()) as { token?: string; userId?: string };
  if (!body.token) throw new Error('device auth failed (no token)');
  await setToken(body.token);
  if (body.userId) await setUserId(body.userId);
}

export function ensureAuth(): Promise<void> {
  if (!inflight) {
    inflight = authenticate().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}
