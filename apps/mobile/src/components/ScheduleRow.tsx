import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { THEME_META, normalizeTheme } from '../domain/lifeTheme';
import { ScheduleItem } from '../domain/schedule';
import { colors, radii } from '../theme/tokens';
import { SoftCard } from './SoftCard';

type ScheduleRowProps = {
  item: ScheduleItem;
  onToggle: (id: string) => void | Promise<void>;
  onPress?: (id: string) => void;
  overlapping?: boolean;
  style?: StyleProp<ViewStyle>;
};

function formatTimeRange(item: ScheduleItem) {
  const start = new Date(item.startsAt);
  const end = new Date(item.endsAt);
  const options = { hour: 'numeric', minute: '2-digit' } as const;
  return `${start.toLocaleTimeString([], options)} - ${end.toLocaleTimeString([], options)}`;
}

export function ScheduleRow({ item, onToggle, onPress, overlapping = false, style }: ScheduleRowProps) {
  const completed = item.status === 'completed';
  const theme = normalizeTheme(item.category);
  const accentColor = completed ? colors.completed : THEME_META[theme].color;

  return (
    <Pressable
      accessibilityLabel={onPress ? `${item.title} 수정` : undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={() => onPress?.(item.id)}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      <SoftCard style={styles.card}>
        <View style={[styles.accent, { backgroundColor: accentColor }]} />
        <View style={styles.content}>
          <Text style={[styles.title, completed && styles.completedTitle]} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>
              {THEME_META[theme].label} · {formatTimeRange(item)}
            </Text>
            {overlapping ? (
              <View style={styles.overlapBadge}>
                <Text style={styles.overlapText}>겹침</Text>
              </View>
            ) : null}
          </View>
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
    </Pressable>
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
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  overlapBadge: {
    backgroundColor: '#FFE9E7',
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  overlapText: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.85,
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
