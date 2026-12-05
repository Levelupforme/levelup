export type SyncKind = 'schedules' | 'progress' | 'reviews' | 'quests' | 'friends';

export type SyncAction = 'pull' | 'push' | 'skip';

const META_KEYS: Record<SyncKind, string> = {
  schedules: 'levelup.sync.schedulesUpdatedAt',
  progress: 'levelup.sync.progressUpdatedAt',
  reviews: 'levelup.sync.reviewsUpdatedAt',
  quests: 'levelup.sync.questsUpdatedAt',
  friends: 'levelup.sync.friendsUpdatedAt',
};

export function syncMetaKey(kind: SyncKind): string {
  return META_KEYS[kind];
}

/**
 * Server wins when its stamp is newer than the last sync.
 * Otherwise push local data, including a first upload when the server is empty.
 */
export function decideSyncAction(input: {
  serverUpdatedAt: string | null;
  localUpdatedAt: string | null;
  localHasData: boolean;
}): SyncAction {
  const { serverUpdatedAt, localUpdatedAt, localHasData } = input;
  if (serverUpdatedAt && (!localUpdatedAt || serverUpdatedAt > localUpdatedAt)) return 'pull';
  if (localHasData) return 'push';
  return 'skip';
}

/**
 * A stored sync stamp means this device has a document, even if schedules were cleared.
 * Before the first sync, only non-empty schedules or any progress/reviews object count.
 */
export function localDocumentHasData(kind: SyncKind, data: unknown, localUpdatedAt: string | null): boolean {
  if (localUpdatedAt) return true;
  if (kind === 'schedules') return Array.isArray(data) && data.length > 0;
  return data != null;
}
