import { StyleSheet, Text, View } from 'react-native';

import { UNLOCK_TABLE } from '../domain/xp';
import { colors } from '../theme/tokens';
import { SoftCard } from './SoftCard';

export function UnlockList({ level }: { level: number }) {
  return (
    <SoftCard style={styles.card}>
      <Text style={styles.title}>해금</Text>
      <View style={styles.list}>
        {UNLOCK_TABLE.map((row) => {
          const unlocked = level >= row.level;
          return (
            <Text key={row.id} style={unlocked ? styles.unlocked : styles.locked}>
              {unlocked ? row.label : `${row.label} · Lv${row.level} 해금`}
            </Text>
          );
        })}
      </View>
    </SoftCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  list: {
    gap: 10,
  },
  unlocked: {
    color: colors.accentBlue,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  },
  locked: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
});
