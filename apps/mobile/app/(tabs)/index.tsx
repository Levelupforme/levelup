import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressRing } from '@/src/components/ProgressRing';
import { ScheduleRow } from '@/src/components/ScheduleRow';
import { SoftCard } from '@/src/components/SoftCard';
import { ScheduleCategory, schedulesForDay } from '@/src/domain/schedule';
import { todayProgress } from '@/src/domain/progress';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii } from '@/src/theme/tokens';

type ChipValue = 'all' | ScheduleCategory;

const chips: { label: string; value: ChipValue }[] = [
  { label: '전체', value: 'all' },
  { label: 'Personal', value: 'personal' },
  { label: 'Work', value: 'work' },
];

function localDayISO(d = new Date()): string {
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

export default function HomeScreen() {
  const [selectedChip, setSelectedChip] = useState<ChipValue>('all');
  const { items, toggle, ready } = useSchedule();
  const todayISO = localDayISO();
  const todayItems = useMemo(() => schedulesForDay(items, todayISO), [items, todayISO]);
  const filteredItems = useMemo(
    () => (selectedChip === 'all' ? todayItems : todayItems.filter((item) => item.category === selectedChip)),
    [selectedChip, todayItems],
  );
  const progress = useMemo(() => todayProgress(items, todayISO), [items, todayISO]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>오늘의 레벨업</Text>
          <Text style={styles.greeting}>
            {greetingByHour()}, 친구
          </Text>
          <Text style={styles.subtitle}>작은 일정부터 차근차근 완료해 볼까요?</Text>
        </View>

        <View style={styles.chips}>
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
        </View>

        <SoftCard style={styles.progressCard}>
          <View style={styles.progressCopy}>
            <Text style={styles.sectionTitle}>진행률</Text>
            <Text style={styles.sectionDescription}>완료한 일정을 체크하면 링이 채워져요.</Text>
          </View>
          <ProgressRing {...progress} size={148} />
        </SoftCard>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>오늘 일정</Text>
          <Text style={styles.itemCount}>{filteredItems.length}개</Text>
        </View>

        {!ready || filteredItems.length === 0 ? (
          <SoftCard style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>오늘의 일정을 추가해 보세요</Text>
            <Text style={styles.emptyDescription}>아래 + 버튼으로 첫 일정을 만들 수 있어요.</Text>
          </SoftCard>
        ) : (
          <View style={styles.list}>
            {filteredItems.map((item) => (
              <ScheduleRow item={item} key={item.id} onToggle={toggle} />
            ))}
          </View>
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
    gap: 20,
    paddingBottom: 120,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  header: {
    gap: 8,
  },
  eyebrow: {
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '800',
  },
  greeting: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
  },
  chips: {
    flexDirection: 'row',
    gap: 10,
  },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.peach,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipActive: {
    backgroundColor: colors.lavender,
    borderColor: colors.lavender,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: colors.card,
  },
  progressCard: {
    alignItems: 'center',
    gap: 16,
  },
  progressCopy: {
    alignSelf: 'stretch',
    gap: 4,
  },
  list: {
    gap: 12,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: -4,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  sectionDescription: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  itemCount: {
    color: colors.textMuted,
    fontSize: 13,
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
