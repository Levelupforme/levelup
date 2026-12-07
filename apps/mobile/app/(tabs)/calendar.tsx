import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/AppIcon';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { DayGrid, WeekGrid } from '@/src/components/ScheduleGrid';
import { TodoList } from '@/src/components/TodoList';
import { WeekStrip } from '@/src/components/WeekStrip';
import { THEME_META, normalizeTheme, type LifeTheme } from '@/src/domain/lifeTheme';
import { useProgress } from '@/src/state/ProgressContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

type ViewMode = 'day' | 'week' | 'month';
type CalendarView = 'schedule' | 'todo';

const views: { label: string; value: CalendarView }[] = [
  { label: '일정', value: 'schedule' },
  { label: '할 일', value: 'todo' },
];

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

function shiftDay(dayISO: string, deltaDays: number): string {
  const d = dateFromDayISO(dayISO);
  d.setDate(d.getDate() + deltaDays);
  return localDayISO(d);
}

function shiftMonth(dayISO: string, delta: number): string {
  const d = dateFromDayISO(dayISO);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + delta + 1, 0).getDate();
  return localDayISO(new Date(d.getFullYear(), d.getMonth() + delta, Math.min(d.getDate(), lastDay)));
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
  const { applyCheckin, ready: progressReady } = useProgress();
  const [mode, setMode] = useState<ViewMode>('day');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<CalendarView>(params.view === 'todo' ? 'todo' : 'schedule');
  useEffect(() => {
    if (params.view === 'todo') setView('todo');
  }, [params.view]);
  const itemDays = useMemo(() => new Set(items.map((item) => localDayISO(new Date(item.startsAt)))), [items]);
  const dayThemeColor = useMemo(() => {
    const map = new Map<string, LifeTheme>();
    for (const item of items) {
      const key = localDayISO(new Date(item.startsAt));
      if (map.has(key)) continue;
      map.set(key, normalizeTheme(item.category));
    }
    return map;
  }, [items]);
  const monthCells = useMemo(() => buildMonthCells(dayISO), [dayISO]);
  const today = localDayISO(new Date());

  const onToggle = async (id: string) => {
    const updated = await toggle(id);
    if (!updated) return;
    if (!progressReady) return;
    await applyCheckin(id, dayKeyFromInstant(updated.startsAt), updated.status === 'completed');
  };

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.topSpacer} />
          <Text style={styles.topTitle}>캘린더</Text>
          <View style={styles.searchButton}>
            <AppIcon color={colors.text} name="search" size={18} />
          </View>
        </View>

        <View style={styles.viewControl}>
          {views.map((item) => {
            const active = view === item.value;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={item.value}
                onPress={() => setView(item.value)}
                style={[styles.viewButton, active && styles.viewButtonActive]}
              >
                <Text style={[styles.viewText, active && styles.viewTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {view === 'todo' ? (
          <TodoList todayISO={today} />
        ) : (
          <>
            <View style={styles.header}>
              <View style={styles.monthNav}>
                <Pressable
                  accessibilityLabel="이전 달"
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setDayISO(shiftMonth(dayISO, -1))}
                >
                  <Text style={styles.monthArrow}>‹</Text>
                </Pressable>
                <Text style={styles.month}>{monthLabel(dayISO)}</Text>
                <Pressable
                  accessibilityLabel="다음 달"
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setDayISO(shiftMonth(dayISO, 1))}
                >
                  <Text style={styles.monthArrow}>›</Text>
                </Pressable>
              </View>
              <View>
                <Pressable
                  accessibilityLabel="보기 방식"
                  accessibilityRole="button"
                  onPress={() => setModeMenuOpen((open) => !open)}
                  style={styles.modePill}
                >
                  <Text style={styles.modePillText}>{modes.find((m) => m.value === mode)?.label}</Text>
                  <Text style={styles.modeCaret}>⌄</Text>
                </Pressable>
                {modeMenuOpen ? (
                  <View style={styles.modeMenu}>
                    {modes.map((item) => {
                      const active = mode === item.value;
                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          key={item.value}
                          onPress={() => {
                            setMode(item.value);
                            setModeMenuOpen(false);
                          }}
                          style={[styles.modeOption, active && styles.modeOptionActive]}
                        >
                          <Text style={[styles.modeText, active && styles.modeTextActive]}>{item.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>

            {mode !== 'week' ? <WeekStrip items={items} onSelect={setDayISO} selectedDayISO={dayISO} /> : null}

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
                  const theme = hasItem ? dayThemeColor.get(cellISO) : undefined;
                  const dotColor = theme ? THEME_META[theme].color : undefined;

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
                          <View
                            style={[
                              styles.monthDot,
                              hasItem && styles.monthDotFilled,
                              hasItem && dotColor ? { backgroundColor: dotColor } : null,
                              active && styles.monthDotActive,
                            ]}
                          />
                        </>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              mode === 'week' ? (
              <WeekGrid
                dayISO={dayISO}
                items={items}
                onPressItem={(id) => router.push(`/schedule/${id}`)}
                onSelectDay={(iso) => {
                  setDayISO(iso);
                  setMode('day');
                }}
                onShiftWeek={(delta) => setDayISO(shiftDay(dayISO, delta))}
              />
              ) : (
              <DayGrid
                dayISO={dayISO}
                items={items}
                onPressItem={(id) => router.push(`/schedule/${id}`)}
                onToggle={onToggle}
                showNowLine={dayISO === today}
              />
              )
            )}
          </>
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
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topSpacer: {
    width: 42,
  },
  topTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '500',
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    height: 42,
    justifyContent: 'center',
    width: 42,
    ...shadows.soft,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  monthNav: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  monthArrow: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '400',
  },
  month: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '500',
    letterSpacing: -0.4,
  },
  viewControl: {
    flexDirection: 'row',
    gap: 10,
  },
  viewButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  viewButtonActive: {
    backgroundColor: colors.card,
    ...shadows.soft,
  },
  viewText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  viewTextActive: {
    color: colors.text,
  },
  modePill: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    ...shadows.soft,
  },
  modePillText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  modeCaret: {
    color: colors.textMuted,
    fontSize: 14,
    marginTop: -6,
  },
  modeMenu: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 4,
    position: 'absolute',
    right: 0,
    top: 46,
    width: 96,
    ...shadows.soft,
  },
  modeOption: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  modeOptionActive: {
    backgroundColor: colors.background,
  },
  modeText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  modeTextActive: {
    color: colors.text,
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
    backgroundColor: colors.chipActive,
  },
  monthDay: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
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
