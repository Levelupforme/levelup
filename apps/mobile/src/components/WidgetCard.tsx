import { StyleSheet, Text, View } from 'react-native';

import type { WidgetSnapshot } from '../domain/widgetSnapshot';
import { colors, radii, shadows } from '../theme/tokens';

export function WidgetCard({ snapshot }: { snapshot: WidgetSnapshot }) {
  return (
    <View style={styles.card} accessibilityLabel={`위젯 ${snapshot.headline}`}>
      <View style={styles.row}>
        <Text style={styles.emoji}>{snapshot.emoji}</Text>
        <View style={styles.copy}>
          <Text style={styles.kicker}>{`Lv ${snapshot.level} · ${snapshot.conditionText}`}</Text>
          <Text style={styles.headline}>{snapshot.headline}</Text>
        </View>
      </View>
      <Text style={styles.hint}>홈 화면 위젯과 같은 요약이에요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...shadows.soft,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  emoji: {
    fontSize: 28,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  headline: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
