import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/AppIcon';
import { BadgeStrip } from '@/src/components/BadgeStrip';
import { CharacterCard } from '@/src/components/CharacterCard';
import { ProgressRing } from '@/src/components/ProgressRing';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { TodoRow } from '@/src/components/TodoList';
import { WidgetCard } from '@/src/components/WidgetCard';
import { LIFE_THEMES, THEME_META, normalizeTheme, themeLabel, type LifeTheme } from '@/src/domain/lifeTheme';
import { schedulesForDay, type ScheduleItem } from '@/src/domain/schedule';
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
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${weekdayNames[d.getDay()]}`;
}

function versionLabel() {
  const version = Constants.expoConfig?.version ?? '-';
  const builtAt = Constants.expoConfig?.extra?.builtAt as string | undefined;
  if (!builtAt) return `v${version}`;
  const d = new Date(builtAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `v${version} (${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())})`;
}

function hm(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function TaskCard({
  item,
  onPress,
  onToggle,
}: {
  item: ScheduleItem;
  onPress: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const color = THEME_META[normalizeTheme(item.category)].color;
  const completed = item.status === 'completed';
  return (
    <Pressable
      accessibilityLabel={`${item.title} 수정`}
      accessibilityRole="button"
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.taskCard, pressed && styles.ctaPressed]}
    >
      <View style={[styles.taskBar, { backgroundColor: color }]} />
      <View style={styles.taskCopy}>
        <Text numberOfLines={1} style={[styles.taskTitle, completed && styles.taskTitleDone]}>
          {item.title}
        </Text>
        <Text style={styles.taskTime}>{`${hm(item.startsAt)} – ${hm(item.endsAt)}`}</Text>
      </View>
      <Pressable
        accessibilityLabel={`${item.title} 완료 토글`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed }}
        hitSlop={10}
        onPress={() => onToggle(item.id)}
        style={[styles.taskCheck, completed && styles.taskCheckOn]}
      >
        {completed ? <Text style={styles.taskCheckMark}>✓</Text> : null}
      </Pressable>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [selectedChip, setSelectedChip] = useState<ChipValue>('all');
  const { items, toggle, ready } = useSchedule();
  const { applyCheckin, condition, level, profile, ready: progressReady, xpProgress } = useProgress();
  const { diaryEligibleToday } = useReview();
  const todayISO = localDayISO();
  const todayItems = useMemo(() => schedulesForDay(items, todayISO), [items, todayISO]);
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
        <View style={styles.headerActions}>
          <View style={styles.iconButton}>
            <AppIcon color={colors.text} name="search" size={18} />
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
            <View style={styles.avatarBadge} />
          </Pressable>
        </View>

        <View style={styles.headerCopy}>
          <Text style={styles.dateLabel}>{todayLabel()}</Text>
          <Text style={styles.greeting}>
            {greetingByHour()}, {profile.displayName || '친구'} 👋
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.chips}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
        >
          {chips.map((chip) => {
            const active = selectedChip === chip.value;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                key={chip.value}
                onPress={() => setSelectedChip(chip.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <SoftCard style={styles.progressCard}>
          <Text style={styles.progressTitle}>{`오늘 일정 ${progress.total}개`}</Text>
          <ProgressRing {...progress} />
        </SoftCard>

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
              <TaskCard
                item={item}
                key={item.id}
                onPress={(id) => router.push(`/schedule/${id}`)}
                onToggle={(id) => void onToggle(id)}
              />
            ))}
          </View>
        )}

        <Text style={styles.sectionTitle}>나의 성장</Text>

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

        <SoftCard style={styles.tipCard}>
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

        <WidgetCard snapshot={widget} />

        <BadgeStrip stickerIds={profile.stickers} />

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

        <Text style={styles.versionText}>
          {`LevelUp ${versionLabel()}\n아이콘 Streamline (CC BY 4.0)`}
        </Text>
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
  headerCopy: {
    gap: 6,
    marginTop: 18,
  },
  dateLabel: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '400',
  },
  greeting: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '500',
    letterSpacing: -0.6,
  },
  headerActions: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    flexDirection: 'row',
    gap: 12,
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
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.lavender,
    borderColor: colors.card,
    borderRadius: radii.pill,
    borderWidth: 2,
    height: 46,
    justifyContent: 'center',
    width: 46,
    ...shadows.soft,
  },
  avatarText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  avatarBadge: {
    backgroundColor: '#FF6B3D',
    borderColor: colors.card,
    borderRadius: 6,
    borderWidth: 2,
    height: 12,
    position: 'absolute',
    right: -1,
    top: -1,
    width: 12,
  },
  chipScroll: {
    marginHorizontal: -20,
  },
  chips: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  chip: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  chipActive: {
    backgroundColor: colors.card,
    ...shadows.soft,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  chipTextActive: {
    color: colors.text,
  },
  progressTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '500',
    letterSpacing: -0.3,
  },
  taskCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 22,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    ...shadows.soft,
  },
  taskBar: {
    alignSelf: 'stretch',
    borderRadius: 2,
    width: 4,
  },
  taskCopy: {
    flex: 1,
    gap: 4,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '500',
  },
  taskTitleDone: {
    color: colors.textMuted,
  },
  taskTime: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '400',
  },
  taskCheck: {
    alignItems: 'center',
    borderColor: '#B8C4FF',
    borderRadius: 11,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  taskCheckOn: {
    backgroundColor: colors.accentBlue,
    borderColor: colors.accentBlue,
  },
  taskCheckMark: {
    color: colors.card,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 8,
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
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  tipCard: {
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 16,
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
  versionText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    textAlign: 'center',
  },
});
