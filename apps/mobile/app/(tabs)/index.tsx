import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BadgeStrip } from '@/src/components/BadgeStrip';
import { CharacterCard } from '@/src/components/CharacterCard';
import { ProgressRing } from '@/src/components/ProgressRing';
import { ScheduleRow } from '@/src/components/ScheduleRow';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { TodoRow } from '@/src/components/TodoList';
import { WidgetCard } from '@/src/components/WidgetCard';
import { LIFE_THEMES, themeLabel, type LifeTheme } from '@/src/domain/lifeTheme';
import { schedulesForDay } from '@/src/domain/schedule';
import { overlappingIds } from '@/src/domain/scheduleConflict';
import { todayProgress } from '@/src/domain/progress';
import { canOpenWeeklyPlan } from '@/src/domain/planSession';
import { dueTodos } from '@/src/domain/todo';
import { explainThemeBalance, themeMinutesForWeek } from '@/src/domain/themeTime';
import { buildWidgetSnapshot } from '@/src/domain/widgetSnapshot';
import { formatReminderClock, nextReminderDraft } from '@/src/notifications/reminderPlan';
import { useProgress } from '@/src/state/ProgressContext';
import { useReview } from '@/src/state/ReviewContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { useTodos } from '@/src/state/TodoContext';
import { colors, radii, shadows } from '@/src/theme/tokens';
import { persistWidgetSnapshot } from '@/src/widgets/widgetBridge';

type ChipValue = 'all' | LifeTheme;

const chips: { label: string; value: ChipValue }[] = [
  { label: '전체', value: 'all' },
  ...LIFE_THEMES.map((value) => ({ label: themeLabel(value), value })),
];

const weekdayNames = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

function localDayISO(d = new Date()): string {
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

function greetingByHour() {
  const hour = new Date().getHours();
  if (hour < 12) return '좋은 아침';
  if (hour < 18) return '좋은 오후';
  return '좋은 저녁';
}

function todayLabel(d = new Date()) {
  return `${weekdayNames[d.getDay()]}, ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export default function HomeScreen() {
  const [selectedChip, setSelectedChip] = useState<ChipValue>('all');
  const { items, toggle, ready } = useSchedule();
  const { applyCheckin, condition, level, profile, ready: progressReady, xpProgress } = useProgress();
  const { diaryEligibleToday } = useReview();
  const todayISO = localDayISO();
  const todayItems = useMemo(() => schedulesForDay(items, todayISO), [items, todayISO]);
  const todayOverlaps = useMemo(() => overlappingIds(todayItems), [todayItems]);
  const { todos, toggle: toggleTodo } = useTodos();
  const homeTodos = useMemo(() => dueTodos(todos, todayISO), [todos, todayISO]);
  const filteredItems = useMemo(
    () => (selectedChip === 'all' ? todayItems : todayItems.filter((item) => item.category === selectedChip)),
    [selectedChip, todayItems],
  );
  const progress = useMemo(() => todayProgress(items, todayISO), [items, todayISO]);
  const widget = useMemo(
    () =>
      buildWidgetSnapshot({
        displayName: profile.displayName,
        level,
        remaining: progress.left,
        condition,
      }),
    [condition, level, profile.displayName, progress.left],
  );
  const weekTip = useMemo(
    () => explainThemeBalance(themeMinutesForWeek(items, todayISO), '이번 주'),
    [items, todayISO],
  );
  const nextReminder = useMemo(() => nextReminderDraft(items), [items]);
  const weeklyPlanUnlocked = canOpenWeeklyPlan(level);

  useEffect(() => {
    if (!ready || !progressReady) return;
    void persistWidgetSnapshot(widget);
  }, [widget, ready, progressReady]);

  const onToggle = async (id: string) => {
    const updated = await toggle(id);
    if (!updated) return;
    if (!progressReady) return;
    await applyCheckin(id, dayKeyFromInstant(updated.startsAt), updated.status === 'completed');
  };

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text style={styles.dateLabel}>{todayLabel()}</Text>
            <Text style={styles.greeting}>
              {greetingByHour()}, {profile.displayName || '친구'} 👋
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View style={styles.iconButton}>
              <Text style={styles.iconGlyph}>⌕</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="프로필"
              onPress={() => router.push('/profile')}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>
                {(profile.displayName || 'LU').slice(0, 2).toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </View>

        <WidgetCard snapshot={widget} />

        <BadgeStrip stickerIds={profile.stickers} />

        <View style={styles.chips}>
          {chips.map((chip) => {
            const active = selectedChip === chip.value;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={chip.value}
                onPress={() => setSelectedChip(chip.value)}
                style={[styles.chip, active && styles.chipActive, shadows.soft]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <CharacterCard
          condition={condition}
          intoLevel={xpProgress.intoLevel}
          lastReaction={profile.lastReaction}
          level={level}
          need={xpProgress.need}
          progress={xpProgress.progress}
          streakCurrent={profile.streak.current}
        />

        <View style={styles.ctaRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/review')}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          >
            <Text style={styles.ctaLabel}>오늘 회고</Text>
          </Pressable>
          {diaryEligibleToday ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/diary')}
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            >
              <Text style={styles.ctaLabel}>성장 일기</Text>
            </Pressable>
          ) : null}
          {weeklyPlanUnlocked ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/plan/week')}
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            >
              <Text style={styles.ctaLabel}>주간 계획</Text>
            </Pressable>
          ) : null}
        </View>

        <SoftCard style={styles.progressCard}>
          <ProgressRing {...progress} />
          <Text style={styles.tipText} numberOfLines={2}>
            {weekTip}
          </Text>
          {nextReminder ? (
            <Text style={styles.reminderText} numberOfLines={1}>
              {`다음 알림 ${formatReminderClock(nextReminder.triggerAt)} · ${nextReminder.body}`}
            </Text>
          ) : (
            <Text style={styles.reminderText}>예정된 알림이 없어요</Text>
          )}
        </SoftCard>

        {homeTodos.length > 0 ? (
          <View style={styles.list}>
            <View style={styles.todoHeader}>
              <Text style={styles.todoTitle}>{`오늘까지 할 일 ${homeTodos.length}`}</Text>
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => router.push({ pathname: '/calendar', params: { view: 'todo' } })}
              >
                <Text style={styles.todoMore}>전체 보기</Text>
              </Pressable>
            </View>
            {homeTodos.slice(0, 3).map((todo) => (
              <TodoRow key={todo.id} onToggle={(id) => void toggleTodo(id)} todayISO={todayISO} todo={todo} />
            ))}
          </View>
        ) : null}

        {!ready || filteredItems.length === 0 ? (
          <SoftCard style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>오늘의 일정을 추가해 보세요</Text>
            <Text style={styles.emptyDescription}>
              AI 탭에서 첫 일정을 만들 수 있어요.
              {weeklyPlanUnlocked ? ' 다음 주는 주간 계획 세션으로 한꺼번에 짜도 좋아요.' : ''}
            </Text>
          </SoftCard>
        ) : (
          <View style={styles.list}>
            {filteredItems.map((item) => (
              <ScheduleRow
                item={item}
                key={item.id}
                onPress={(id) => router.push(`/schedule/${id}`)}
                onToggle={onToggle}
                overlapping={todayOverlaps.has(item.id)}
              />
            ))}
          </View>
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
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerCopy: {
    flex: 1,
    gap: 4,
    paddingRight: 12,
  },
  dateLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  greeting: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    height: 42,
    justifyContent: 'center',
    width: 42,
    ...shadows.soft,
  },
  iconGlyph: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.lavender,
    borderRadius: radii.pill,
    height: 42,
    justifyContent: 'center',
    width: 42,
    ...shadows.soft,
  },
  avatarText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  chips: {
    flexDirection: 'row',
    gap: 10,
  },
  chip: {
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  chipActive: {
    backgroundColor: colors.chipActive,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  chipTextActive: {
    color: colors.card,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cta: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.card,
    flex: 1,
    paddingVertical: 16,
    ...shadows.soft,
  },
  ctaPressed: {
    opacity: 0.72,
  },
  ctaLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  progressCard: {
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  tipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  reminderText: {
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  todoHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  todoTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  todoMore: {
    color: colors.accentBlue,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  emptyDescription: {
    color: colors.textMuted,
    fontSize: 14,
  },
});
