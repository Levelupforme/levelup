import AsyncStorage from '@react-native-async-storage/async-storage';

import type { WidgetSnapshot } from '../domain/widgetSnapshot.ts';

/** Shared key for a future native home-screen widget extension to read. */
export const WIDGET_SNAPSHOT_KEY = 'levelup.widget.snapshot.v1';

export async function persistWidgetSnapshot(
  snapshot: WidgetSnapshot,
  storage: { setItem: (key: string, value: string) => Promise<void> } = AsyncStorage,
): Promise<void> {
  await storage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
}

export function parseWidgetSnapshot(raw: string | null): WidgetSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WidgetSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.headline !== 'string' || typeof parsed.level !== 'number') return null;
    return parsed as WidgetSnapshot;
  } catch {
    return null;
  }
}
