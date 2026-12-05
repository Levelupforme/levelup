import { StyleSheet, Text, View } from 'react-native';

import { conditionEmoji, conditionLabel, type CharacterCondition } from '../domain/character';
import { colors } from '../theme/tokens';
import { SoftCard } from './SoftCard';
import { XpBar } from './XpBar';

type CharacterCardProps = {
  condition: CharacterCondition;
  streakCurrent: number;
  level: number;
  intoLevel: number;
  need: number;
  progress: number;
  lastReaction: string | null;
};

export function CharacterCard({
  condition,
  streakCurrent,
  level,
  intoLevel,
  need,
  progress,
  lastReaction,
}: CharacterCardProps) {
  return (
    <SoftCard style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.emoji}>{conditionEmoji(condition)}</Text>
        <Text style={styles.condition}>{conditionLabel(condition)}</Text>
        <Text style={styles.streak}>{`🔥 ${streakCurrent}일`}</Text>
      </View>
      <XpBar intoLevel={intoLevel} level={level} need={need} progress={progress} />
      {lastReaction ? <Text style={styles.reaction}>{lastReaction}</Text> : null}
    </SoftCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  emoji: {
    fontSize: 36,
    lineHeight: 42,
  },
  condition: {
    color: colors.text,
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  streak: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  reaction: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
});
