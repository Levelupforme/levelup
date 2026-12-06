import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { THEME_META, normalizeTheme } from '../domain/lifeTheme';
import { ScheduleItem } from '../domain/schedule';
import { colors, radii } from '../theme/tokens';
import { SoftCard } from './SoftCard';

type ScheduleRowProps = {
  item: ScheduleItem;
  onToggle: (id: string) => void | Promise<void>;
  style?: StyleProp<ViewStyle>;
};

function formatTimeRange(item: ScheduleItem) {
  const start = new Date(item.startsAt);
  const end = new Date(item.endsAt);
  const options = { hour: 'numeric', minute: '2-digit' } as const;
  return `${start.toLocaleTimeString([], options)} - ${end.toLocaleTimeString([], options)}`;
}

export function ScheduleRow({ item, onToggle, style }: ScheduleRowProps) {
  const completed = item.status === 'completed';
  const theme = normalizeTheme(item.category);
  const accentColor = completed ? colors.completed : THEME_META[theme].color;

  return (
    <SoftCard style={[styles.card, style]}>
      <View style={[styles.accent, { backgroundColor: accentColor }]} />
      <View style={styles.content}>
        <Text style={[styles.title, completed && styles.completedTitle]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.meta}>
          {THEME_META[theme].label} · {formatTimeRange(item)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={`${item.title} 완료 토글`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed }}
        hitSlop={10}
        onPress={() => onToggle(item.id)}
        style={[styles.checkbox, completed && styles.checkboxChecked]}
      >
        {completed ? <Text style={styles.checkmark}>✓</Text> : null}
      </Pressable>
    </SoftCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
    minHeight: 78,
    paddingLeft: 14,
    paddingRight: 16,
    paddingVertical: 16,
  },
  accent: {
    borderRadius: radii.pill,
    height: 42,
    width: 4,
  },
  content: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  completedTitle: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 6,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.remaining,
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  checkboxChecked: {
    backgroundColor: colors.accentBlue,
    borderColor: colors.accentBlue,
  },
  checkmark: {
    color: colors.card,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 17,
  },
});
