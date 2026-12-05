import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '../theme/tokens';

type ProgressRingProps = {
  total: number;
  completed: number;
  inProgress: number;
  left: number;
  rate: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function ProgressRing({
  total,
  completed,
  inProgress,
  left,
  rate,
  size = 118,
  style,
}: ProgressRingProps) {
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const completedLen = circumference * (total === 0 ? 0 : completed / total);
  const inProgressLen = circumference * (total === 0 ? 0 : inProgress / total);
  const remainingLen = circumference - completedLen - inProgressLen;

  return (
    <View
      accessibilityLabel={`오늘 일정 ${total}개, 완료 ${completed}, 진행 ${inProgress}, 남음 ${left}`}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, rate)) * 100) }}
      style={[styles.wrap, style]}
    >
      <View style={styles.legend}>
        <LegendDot color={colors.completed} label={`${completed}개 완료`} />
        <LegendDot color={colors.inProgress} label={`${inProgress}개 진행 중`} />
        <LegendDot color={colors.remaining} label={`${left}개 남음`} />
      </View>

      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={radius}
            stroke={colors.remaining}
            strokeDasharray={`${remainingLen} ${circumference}`}
            strokeDashoffset={-(completedLen + inProgressLen)}
            strokeLinecap="round"
            strokeWidth={stroke}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={radius}
            stroke={colors.inProgress}
            strokeDasharray={`${inProgressLen} ${circumference}`}
            strokeDashoffset={-completedLen}
            strokeLinecap="round"
            strokeWidth={stroke}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={radius}
            stroke={colors.completed}
            strokeDasharray={`${completedLen} ${circumference}`}
            strokeLinecap="round"
            strokeWidth={stroke}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.centerLabel}>
          <Text style={styles.centerCount}>{total}</Text>
          <Text style={styles.centerCaption}>오늘 일정</Text>
        </View>
      </View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 18,
    justifyContent: 'space-between',
    width: '100%',
  },
  legend: {
    flex: 1,
    gap: 12,
  },
  legendRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  dot: {
    borderRadius: 999,
    height: 10,
    width: 10,
  },
  legendText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  centerLabel: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCount: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  centerCaption: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});
