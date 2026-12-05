import { STICKER_BY_MILESTONE } from './character.ts';

export type BadgeDef = {
  id: string;
  emoji: string;
  label: string;
  hint: string;
};

export const BADGE_CATALOG: BadgeDef[] = [
  { id: 'sticker_spark', emoji: '✨', label: '스파크', hint: '스트릭 3일' },
  { id: 'sticker_flame', emoji: '🔥', label: '플레임', hint: '스트릭 7일' },
  { id: 'sticker_moon', emoji: '🌙', label: '문', hint: '스트릭 14일' },
  { id: 'sticker_crown', emoji: '👑', label: '크라운', hint: '스트릭 30일' },
];

export function badgeLabel(id: string): string {
  return BADGE_CATALOG.find((b) => b.id === id)?.label ?? id;
}

export function ownedBadges(stickerIds: string[]): BadgeDef[] {
  const set = new Set(stickerIds);
  return BADGE_CATALOG.filter((b) => set.has(b.id));
}

export function badgeSlots(stickerIds: string[]): Array<BadgeDef & { owned: boolean }> {
  const set = new Set(stickerIds);
  return BADGE_CATALOG.map((b) => ({ ...b, owned: set.has(b.id) }));
}

/** Sanity: catalog ids match milestone stickers */
export function milestoneBadgeIds(): string[] {
  return Object.values(STICKER_BY_MILESTONE);
}
