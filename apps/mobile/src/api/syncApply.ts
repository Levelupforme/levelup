import type { SyncKind } from './syncPlan';

type Applier = (data: unknown) => void;

const appliers = new Map<SyncKind, Applier>();

export function registerSyncApplier(kind: SyncKind, apply: Applier): () => void {
  appliers.set(kind, apply);
  return () => {
    if (appliers.get(kind) === apply) appliers.delete(kind);
  };
}

export function applySyncedDocument(kind: SyncKind, data: unknown): void {
  appliers.get(kind)?.(data);
}
