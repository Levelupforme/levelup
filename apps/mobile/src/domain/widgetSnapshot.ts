import type { CharacterCondition } from './character.ts';
import { conditionEmoji, conditionLabel } from './character.ts';

export type WidgetSnapshot = {
  displayName: string;
  level: number;
  remaining: number;
  condition: CharacterCondition;
  emoji: string;
  conditionText: string;
  headline: string;
};

export function buildWidgetSnapshot(input: {
  displayName: string;
  level: number;
  remaining: number;
  condition: CharacterCondition;
}): WidgetSnapshot {
  const name = input.displayName.trim() || '친구';
  const remaining = Math.max(0, Math.floor(input.remaining));
  const emoji = conditionEmoji(input.condition);
  const conditionText = conditionLabel(input.condition);
  const headline =
    remaining === 0 ? `${name} · 오늘 일정 완료!` : `${name} · 남은 일정 ${remaining}개`;
  return {
    displayName: name,
    level: Math.max(1, input.level),
    remaining,
    condition: input.condition,
    emoji,
    conditionText,
    headline,
  };
}
