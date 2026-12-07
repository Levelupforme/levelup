import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { THEME_META, normalizeTheme } from '../domain/lifeTheme';
import { ScheduleItem } from '../domain/schedule';
import { colors, radii } from '../theme/tokens';
import { ScheduleRow } from './ScheduleRow';
import { SoftCard } from './SoftCard';

type TimelineProps = {
  dayISO: string;
  items: ScheduleItem[];
  onToggle: (id: string) => void | Promise<void>;
  onPressItem?: (id: string) => void;
  overlappingIds?: Set<string>;
  showNowLine?: boolean;
  style?: StyleProp<ViewStyle>;
};

function formatHour(item: ScheduleItem) {
  return new Date(item.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function Timeline({
  dayISO,
  items,
  onToggle,
  onPressItem,
  overlappingIds,
  showNowLine = dayISO === todayISO(),
  style,
}: TimelineProps) {
  return (
    <View style={[styles.container, style]}>
      {showNowLine ? (
        <View style={styles.nowLine}>
          <Text style={styles.nowText}>지금</Text>
          <View style={styles.nowRule} />
        </View>
      ) : null}

      {items.length === 0 ? (
        <SoftCard style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>선택한 날짜에 일정이 없어요</Text>
          <Text style={styles.emptyDescription}>AI 탭에서 새 일정을 만들어 보세요.</Text>
        </SoftCard>
      ) : (
        items.map((item) => {
          const theme = normalizeTheme(item.category);
          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.hourGutter}>
                <Text style={styles.hourText}>{formatHour(item)}</Text>
                <View style={[styles.gutterDot, { backgroundColor: THEME_META[theme].color }]} />
              </View>
              <ScheduleRow
                item={item}
                onPress={onPressItem}
                onToggle={onToggle}
                overlapping={overlappingIds?.has(item.id) ?? false}
                style={styles.scheduleRow}
              />
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  nowLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginLeft: 2,
  },
  nowText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '800',
    width: 42,
  },
  nowRule: {
    backgroundColor: colors.danger,
    borderRadius: radii.pill,
    flex: 1,
    height: 2,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  hourGutter: {
    alignItems: 'center',
    gap: 7,
    width: 48,
  },
  hourText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  gutterDot: {
    backgroundColor: colors.remaining,
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  scheduleRow: {
    flex: 1,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  emptyDescription: {
    color: colors.textMuted,
    fontSize: 14,
  },
});
