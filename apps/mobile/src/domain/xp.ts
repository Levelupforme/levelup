export const XP_CHECKIN = 10;
export const XP_DAY_STREAK = 20;
export const XP_DAILY_REVIEW = 25;
export const POINTS_DAILY_REVIEW = 5;
export const XP_WEEKLY_CHECK = 40;
export const POINTS_WEEKLY_CHECK = 10;
export const BOND_WEEKLY_CHECK = 3;
export const XP_DIARY = 15;
export const XP_MILESTONES: Record<number, number> = {
  3: 15,
  7: 30,
  14: 50,
  30: 80,
};

const CUMULATIVE = [0, 0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

export type Unlock = { id: string; label: string; level: number };

export const UNLOCK_TABLE: Unlock[] = [
  { id: 'daily_plan', label: '일간 계획 · 캘린더 보기', level: 1 },
  { id: 'basic_skin', label: '기본 스킨/스티커', level: 1 },
  { id: 'weekly_plan', label: '주간 계획 세션', level: 3 },
  { id: 'quest_join', label: '퀘스트 참가', level: 4 },
  { id: 'month_year_plan', label: '월·연 계획 세션', level: 5 },
  { id: 'quest_create_1', label: '퀘스트 1개 개설', level: 6 },
  { id: 'quest_create_2', label: '개설 수 증가', level: 7 },
  { id: 'quest_parallel', label: '동시 참가 수 증가', level: 8 },
  { id: 'friend_invite', label: '친구 초대 · 추가 꾸미기', level: 9 },
];

export function cumulativeXpForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level <= 10) return CUMULATIVE[level];
  return CUMULATIVE[10] + (level - 10) * 800;
}

export function levelFromXp(xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (cumulativeXpForLevel(level + 1) <= safe) level += 1;
  return level;
}

export function applyXp(currentXp: number, delta: number): number {
  return Math.max(0, currentXp + delta);
}

export function xpToNextLevel(xp: number) {
  const level = levelFromXp(xp);
  const floor = cumulativeXpForLevel(level);
  const next = cumulativeXpForLevel(level + 1);
  const need = next - floor;
  const intoLevel = xp - floor;
  return { level, intoLevel, need, progress: need === 0 ? 1 : intoLevel / need };
}

export function unlocksForLevel(level: number): Unlock[] {
  return UNLOCK_TABLE.filter((u) => u.level <= level);
}

export function isUnlocked(level: number, unlockId: string): boolean {
  const row = UNLOCK_TABLE.find((u) => u.id === unlockId);
  return !!row && level >= row.level;
}
