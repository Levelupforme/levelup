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
  size = 76,
  style,
}: ProgressRingProps) {
  const stroke = 10;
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
          {inProgressLen > 0 ? (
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
          ) : null}
          {completedLen > 0 ? (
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
          ) : null}
        </Svg>
      </View>

      <View style={styles.legend}>
        <LegendStat color={colors.completed} count={completed} caption="완료" />
        <LegendStat color={colors.inProgress} count={inProgress} caption="진행 중" />
        <LegendStat color={colors.remaining} count={left} caption="남음" />
      </View>
    </View>
  );
}

function LegendStat({ color, count, caption }: { color: string; count: number; caption: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.statCount}>{`${count}개`}</Text>
      </View>
      <Text style={styles.statCaption}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
    width: '100%',
  },
  legend: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stat: {
    gap: 2,
  },
  statTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  statCount: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  statCaption: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 14,
  },
});
