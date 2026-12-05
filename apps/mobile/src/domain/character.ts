export type CharacterCondition = 'sleepy' | 'ok' | 'happy' | 'glow';

export const STICKER_BY_MILESTONE: Record<number, string> = {
  3: 'sticker_spark',
  7: 'sticker_flame',
  14: 'sticker_moon',
  30: 'sticker_crown',
};

export function conditionFromRate(rate: number): CharacterCondition {
  if (rate < 0.3) return 'sleepy';
  if (rate < 0.7) return 'ok';
  if (rate < 0.9) return 'happy';
  return 'glow';
}

export function reactionFor(event: 'checkin' | 'undo' | 'streak' | 'levelup'): string {
  switch (event) {
    case 'checkin':
      return '잘했어! 오늘도 한 칸 올라갔어요.';
    case 'undo':
      return '괜찮아, 다시 하면 돼.';
    case 'streak':
      return '연속 달성! 불꽃이 커졌어요.';
    case 'levelup':
      return '레벨 업! 새로운 길이 열렸어요.';
  }
}

export function applyBond(bond: number, delta: number): number {
  return Math.max(0, bond + delta);
}

export function conditionEmoji(c: CharacterCondition): string {
  switch (c) {
    case 'sleepy':
      return '😴';
    case 'ok':
      return '🙂';
    case 'happy':
      return '😊';
    case 'glow':
      return '🌟';
  }
}

export function conditionLabel(c: CharacterCondition): string {
  switch (c) {
    case 'sleepy':
      return '졸린 중';
    case 'ok':
      return '평온';
    case 'happy':
      return '신남';
    case 'glow':
      return '반짝';
  }
}
