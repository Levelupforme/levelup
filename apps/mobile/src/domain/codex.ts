import { STICKER_BY_MILESTONE } from './character.ts';
import { UNLOCK_TABLE } from './xp.ts';

export type CodexSkin = {
  id: string;
  label: string;
  unlockLevel: number;
  owned: boolean;
};

export type CodexSticker = {
  id: string;
  label: string;
  milestone: number;
  owned: boolean;
};

export type CodexSnapshot = {
  skins: CodexSkin[];
  stickers: CodexSticker[];
  longestStreak: number;
  diaryCount: number;
};

const SKINS: { id: string; label: string; unlockLevel: number }[] = [
  { id: 'default', label: '기본 스킨', unlockLevel: 1 },
  { id: 'soft_dawn', label: '새벽 소프트', unlockLevel: 3 },
  { id: 'quest_glow', label: '퀘스트 글로우', unlockLevel: 6 },
  { id: 'friend_ribbon', label: '친구 리본', unlockLevel: 9 },
];

const STICKER_LABEL: Record<string, string> = {
  sticker_spark: '스파크',
  sticker_flame: '플레임',
  sticker_moon: '문',
  sticker_crown: '크라운',
};

export function buildCodex(input: {
  level: number;
  stickers: string[];
  longestStreak: number;
  diaryCount: number;
}): CodexSnapshot {
  const owned = new Set(input.stickers);
  const skins = SKINS.map((s) => ({
    ...s,
    owned: input.level >= s.unlockLevel,
  }));
  const stickers: CodexSticker[] = Object.entries(STICKER_BY_MILESTONE).map(([milestone, id]) => ({
    id,
    label: STICKER_LABEL[id] ?? id,
    milestone: Number(milestone),
    owned: owned.has(id),
  }));
  return {
    skins,
    stickers,
    longestStreak: Math.max(0, input.longestStreak),
    diaryCount: Math.max(0, input.diaryCount),
  };
}

export function codexUnlockHints(level: number): string[] {
  return UNLOCK_TABLE.filter((u) => u.level > level)
    .slice(0, 3)
    .map((u) => `Lv${u.level} · ${u.label}`);
}
