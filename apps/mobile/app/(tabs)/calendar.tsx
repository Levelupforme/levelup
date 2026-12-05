import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Timeline } from '@/src/components/Timeline';
import { WeekStrip } from '@/src/components/WeekStrip';
import { schedulesForDay } from '@/src/domain/schedule';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

type ViewMode = 'day' | 'week' | 'month';

const modes: { label: string; value: ViewMode }[] = [
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

const weekdayLabels = ['일', '월', '화', '수', '목', '금', '토'];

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

function monthLabel(dayISO: string) {
  const date = dateFromDayISO(dayISO);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
}

function buildMonthCells(dayISO: string) {
  const selected = dateFromDayISO(dayISO);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: firstDay.getDay() }, () => null);

  for (let day = 1; day <= lastDay; day += 1) {
    cells.push(new Date(year, month, day));
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

export default function CalendarScreen() {
  const { dayISO, items, setDayISO, toggle } = useSchedule();
  const [mode, setMode] = useState<ViewMode>('day');
  const dayItems = useMemo(() => schedulesForDay(items, dayISO), [items, dayISO]);
  const itemDays = useMemo(() => new Set(items.map((item) => localDayISO(new Date(item.startsAt)))), [items]);
  const monthCells = useMemo(() => buildMonthCells(dayISO), [dayISO]);
  const today = localDayISO(new Date());

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>캘린더</Text>
          <Text style={styles.month}>{monthLabel(dayISO)}</Text>
        </View>

        <View style={styles.modeControl}>
          {modes.map((item) => {
            const active = mode === item.value;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={item.value}
                onPress={() => setMode(item.value)}
                style={[styles.modeButton, active && styles.modeButtonActive]}
              >
                <Text style={[styles.modeText, active && styles.modeTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <WeekStrip items={items} onSelect={setDayISO} selectedDayISO={dayISO} />

        {mode === 'month' ? (
          <View style={styles.monthGrid}>
            {weekdayLabels.map((label) => (
              <Text key={label} style={styles.weekday}>
                {label}
              </Text>
            ))}
            {monthCells.map((cell, index) => {
              const cellISO = cell ? localDayISO(cell) : `blank-${index}`;
              const active = cellISO === dayISO;
              const hasItem = cell ? itemDays.has(cellISO) : false;

              return (
                <Pressable
                  accessibilityRole={cell ? 'button' : undefined}
                  accessibilityState={cell ? { selected: active } : undefined}
                  disabled={!cell}
                  key={cellISO}
                  onPress={() => cell && setDayISO(cellISO)}
                  style={[styles.monthCell, active && styles.monthCellActive]}
                >
                  {cell ? (
                    <>
                      <Text style={[styles.monthDay, active && styles.monthDayActive]}>{cell.getDate()}</Text>
                      <View style={[styles.monthDot, hasItem && styles.monthDotFilled, active && styles.monthDotActive]} />
                    </>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Timeline dayISO={dayISO} items={dayItems} onToggle={toggle} showNowLine={dayISO === today} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: 18,
    paddingBottom: 116,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '800',
  },
  month: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  modeControl: {
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    flexDirection: 'row',
    padding: 5,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 9,
  },
  modeButtonActive: {
    backgroundColor: colors.accentBlue,
  },
  modeText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  modeTextActive: {
    color: colors.card,
  },
  monthGrid: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    rowGap: 8,
    ...shadows.soft,
  },
  weekday: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    paddingBottom: 8,
    textAlign: 'center',
    width: `${100 / 7}%`,
  },
  monthCell: {
    alignItems: 'center',
    borderRadius: 16,
    gap: 5,
    height: 48,
    justifyContent: 'center',
    width: `${100 / 7}%`,
  },
  monthCellActive: {
    backgroundColor: colors.text,
  },
  monthDay: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  monthDayActive: {
    color: colors.card,
  },
  monthDot: {
    borderRadius: radii.pill,
    height: 5,
    width: 5,
  },
  monthDotActive: {
    backgroundColor: colors.accentBlue,
  },
  monthDotFilled: {
    backgroundColor: colors.accentBlue,
  },
});
