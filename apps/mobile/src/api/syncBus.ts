import { syncAll } from './sync';

export const SYNC_DEBOUNCE_MS = 1500;

let timer: ReturnType<typeof setTimeout> | null = null;

export function scheduleSyncDebounced(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncAll();
  }, SYNC_DEBOUNCE_MS);
}
