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

const TICK_COUNT = 60;
const TICK_WIDTH = 8;
const TICK_HEIGHT = 12;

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
  const radius = size / 2 - TICK_HEIGHT / 2;

  return (
    <View
      style={[styles.container, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clampedRate * 100) }}
      accessibilityLabel={`오늘 일정 진행률 ${percentage(clampedRate)}`}
    >
      <View style={[styles.ring, ringSize]}>
        <View pointerEvents="none" style={styles.ticks}>
          {Array.from({ length: TICK_COUNT }, (_, index) => {
            const filled = (index + 0.5) / TICK_COUNT <= clampedRate;
            const angle = (index / TICK_COUNT) * 360;
            return (
              <View
                key={index}
                style={[
                  styles.tick,
                  {
                    backgroundColor: filled ? colors.completed : colors.remaining,
                    transform: [{ rotate: `${angle}deg` }, { translateY: -radius }],
                  },
                ]}
              />
            );
          })}
        </View>
        <Text style={styles.rate}>{percentage(clampedRate)}</Text>
        <Text style={styles.total}>오늘 일정 {total}개</Text>
      </View>

      <View style={styles.counts}>
        <Text style={styles.countText}>완료 {completed}</Text>
        <Text style={styles.countText}>진행 {inProgress}</Text>
        <Text style={styles.countText}>남음 {left}</Text>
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
    justifyContent: 'center',
  },
  ticks: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    borderRadius: radii.pill,
    height: TICK_HEIGHT,
    position: 'absolute',
    width: TICK_WIDTH,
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
