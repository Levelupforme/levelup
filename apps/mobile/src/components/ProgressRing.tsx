import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radii } from '../theme/tokens';

type ProgressRingProps = {
  total: number;
  completed: number;
  inProgress: number;
  left: number;
  rate: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

function percentage(rate: number) {
  return `${Math.round(Math.max(0, Math.min(1, rate)) * 100)}%`;
}

export function ProgressRing({
  total,
  completed,
  inProgress,
  left,
  rate,
  size = 156,
  style,
}: ProgressRingProps) {
  const clampedRate = Math.max(0, Math.min(1, rate));
  const ringSize = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };
  const markerOffset = size / 2 - 7;

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clampedRate * 100) }}
      accessibilityLabel={`오늘 일정 진행률 ${percentage(clampedRate)}`}
    >
      <View style={[styles.ring, ringSize]}>
        <View
          style={[
            styles.marker,
            {
              transform: [{ rotate: `${clampedRate * 360}deg` }, { translateY: -markerOffset }],
            },
          ]}
        />
        <Text style={styles.rate}>{percentage(clampedRate)}</Text>
        <Text style={styles.total}>{total} tasks today</Text>
      </View>

      <View style={styles.counts}>
        <Text style={styles.countText}>Done {completed}</Text>
        <Text style={styles.countText}>Doing {inProgress}</Text>
        <Text style={styles.countText}>Left {left}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 12,
  },
  ring: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.remaining,
    borderWidth: 12,
    justifyContent: 'center',
  },
  marker: {
    backgroundColor: colors.completed,
    borderColor: colors.card,
    borderRadius: radii.pill,
    borderWidth: 2,
    height: 14,
    position: 'absolute',
    width: 14,
  },
  rate: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '700',
  },
  total: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  counts: {
    flexDirection: 'row',
    gap: 10,
  },
  countText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
});
