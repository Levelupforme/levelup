import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { Timeline } from '@/src/components/Timeline';
import { WeekStrip } from '@/src/components/WeekStrip';
import { schedulesForDay } from '@/src/domain/schedule';
import { useProgress } from '@/src/state/ProgressContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

type ViewMode = 'day' | 'week' | 'month';

const modes: { label: string; value: ViewMode }[] = [
  { label: '일', value: 'day' },
  { label: '주', value: 'week' },
  { label: '월', value: 'month' },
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

function dayKeyFromInstant(iso: string): string {
  const d = new Date(iso);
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
  const { applyCheckin } = useProgress();
  const [mode, setMode] = useState<ViewMode>('day');
  const dayItems = useMemo(() => schedulesForDay(items, dayISO), [items, dayISO]);
  const itemDays = useMemo(() => new Set(items.map((item) => localDayISO(new Date(item.startsAt)))), [items]);
  const monthCells = useMemo(() => buildMonthCells(dayISO), [dayISO]);
  const today = localDayISO(new Date());

  const onToggle = async (id: string) => {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    const becomingCompleted = item.status !== 'completed';
    await toggle(id);
    await applyCheckin(id, dayKeyFromInstant(item.startsAt), becomingCompleted);
  };

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.month}>{monthLabel(dayISO)}</Text>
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
          <Timeline dayISO={dayISO} items={dayItems} onToggle={onToggle} showNowLine={dayISO === today} />
        )}
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 18,
    paddingBottom: 130,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  month: {
    color: colors.text,
    flex: 1,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    paddingRight: 12,
  },
  modeControl: {
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    flexDirection: 'row',
    padding: 4,
    ...shadows.soft,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  modeButtonActive: {
    backgroundColor: colors.chipActive,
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
