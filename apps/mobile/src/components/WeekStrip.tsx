import { Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME_META, normalizeTheme, type LifeTheme } from '../domain/lifeTheme';
import { ScheduleItem } from '../domain/schedule';
import { colors, radii, shadows } from '../theme/tokens';

type WeekStripProps = {
  items: ScheduleItem[];
  onSelect: (dayISO: string) => void;
  selectedDayISO: string;
};

const weekLabels = ['일', '월', '화', '수', '목', '금', '토'];

function dateFromDayISO(dayISO: string) {
  const [year, month, day] = dayISO.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function localDayISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function itemDayISO(item: ScheduleItem) {
  return localDayISO(new Date(item.startsAt));
}

export function WeekStrip({ items, onSelect, selectedDayISO }: WeekStripProps) {
  const selected = dateFromDayISO(selectedDayISO);
  const weekStart = new Date(selected);
  weekStart.setDate(selected.getDate() - selected.getDay());

  const themeByDay = new Map<string, LifeTheme>();
  for (const item of items) {
    const key = itemDayISO(item);
    if (themeByDay.has(key)) continue;
    themeByDay.set(key, normalizeTheme(item.category));
  }

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });

  return (
    <View style={styles.container}>
      {days.map((day) => {
        const dayISO = localDayISO(day);
        const active = dayISO === selectedDayISO;
        const theme = themeByDay.get(dayISO);
        const hasItem = !!theme;
        const dotColor = theme ? THEME_META[theme].color : undefined;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            key={dayISO}
            onPress={() => onSelect(dayISO)}
            style={styles.day}
          >
            <Text style={[styles.weekLabel, active && styles.weekLabelActive]}>{weekLabels[day.getDay()]}</Text>
            <View style={[styles.dateBubble, active && styles.dateBubbleActive]}>
              <Text style={[styles.dateText, active && styles.dateTextActive]}>{day.getDate()}</Text>
            </View>
            <View
              style={[
                styles.dot,
                hasItem && styles.dotFilled,
                hasItem && dotColor ? { backgroundColor: dotColor } : null,
                active && styles.dotActive,
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 10,
    ...shadows.soft,
  },
  day: {
    alignItems: 'center',
    flex: 1,
    gap: 7,
    paddingVertical: 6,
  },
  weekLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  weekLabelActive: {
    color: colors.text,
  },
  dateBubble: {
    alignItems: 'center',
    borderRadius: radii.pill,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  dateBubbleActive: {
    backgroundColor: colors.chipActive,
  },
  dateText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  dateTextActive: {
    color: colors.card,
  },
  dot: {
    borderRadius: radii.pill,
    height: 5,
    width: 5,
  },
  dotActive: {
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: colors.peach,
  },
});
