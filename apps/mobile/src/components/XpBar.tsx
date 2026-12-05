import { StyleSheet, Text, View } from 'react-native';

import { colors, radii } from '../theme/tokens';

type XpBarProps = {
  level: number;
  intoLevel: number;
  need: number;
  progress: number;
};

export function XpBar({ level, intoLevel, need, progress }: XpBarProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  return (
    <View
      accessibilityLabel={`레벨 ${level}, ${intoLevel} / ${need} XP`}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={styles.wrap}
    >
      <Text style={styles.label}>{`Lv ${level} · ${intoLevel}/${need} XP`}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clamped * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    width: '100%',
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  track: {
    backgroundColor: colors.lavender,
    borderRadius: radii.pill,
    height: 10,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    height: '100%',
  },
});
