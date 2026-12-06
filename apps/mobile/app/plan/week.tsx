import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import {
  canOpenWeeklyPlan,
  daysInInclusiveRange,
  draftsToCreateInputs,
  emptyDraft,
  nextWeekRangeFrom,
  type PlanDraft,
} from '@/src/domain/planSession';
import { schedulesForDay } from '@/src/domain/schedule';
import { findConflicts, summarizeConflicts } from '@/src/domain/scheduleConflict';
import { parseDayParts } from '@/src/domain/weeklyCheck';
import { useProgress } from '@/src/state/ProgressContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii } from '@/src/theme/tokens';

const weekdayNames = ['일', '월', '화', '수', '목', '금', '토'];

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayLabel(dayISO: string) {
  const { date } = parseDayParts(dayISO);
  return `${date.getMonth() + 1}/${date.getDate()} (${weekdayNames[date.getDay()]})`;
}

export default function WeeklyPlanScreen() {
  const todayISO = localDayISO();
  const range = useMemo(() => nextWeekRangeFrom(todayISO), [todayISO]);
  const days = useMemo(() => daysInInclusiveRange(range.start, range.end), [range]);
  const { level } = useProgress();
  const { items, addMany, ready } = useSchedule();
  const unlocked = canOpenWeeklyPlan(level);
  const [drafts, setDrafts] = useState<PlanDraft[]>(() => [emptyDraft(range.start)]);
  const [error, setError] = useState('');
  const [forceConflict, setForceConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  function updateDraft(index: number, patch: Partial<PlanDraft>) {
    setDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function removeDraft(index: number) {
    setDrafts((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  async function handleSave() {
    if (savingRef.current || !unlocked) return;
    const filled = drafts.filter((d) => d.title.trim());
    if (filled.length === 0) {
      setError('최소 한 개의 일정을 입력해 주세요.');
      return;
    }
    const parsed = draftsToCreateInputs(filled);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const conflicts = parsed.inputs.flatMap((input) => findConflicts(items, input));
    if (conflicts.length > 0 && !forceConflict) {
      setError(`${summarizeConflicts(conflicts)} 한 번 더 누르면 그대로 저장해요.`);
      setForceConflict(true);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await addMany(parsed.inputs);
      router.back();
    } catch {
      savingRef.current = false;
      setSaving(false);
      setForceConflict(false);
      setError('저장에 실패했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <ScreenBackdrop>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.eyebrow}>주간 계획 세션</Text>
            <Text style={styles.title}>{`${range.start.slice(5)} ~ ${range.end.slice(5)}`}</Text>
            <Text style={styles.subtitle}>다음 주 일정을 한 번에 채워 넣어요.</Text>
          </View>

          {!unlocked ? (
            <SoftCard>
              <Text style={styles.muted}>Lv3부터 주간 계획 세션을 쓸 수 있어요.</Text>
            </SoftCard>
          ) : !ready ? (
            <SoftCard>
              <Text style={styles.muted}>일정을 불러오는 중이에요.</Text>
            </SoftCard>
          ) : (
            <>
              <SoftCard style={styles.card}>
                <Text style={styles.cardTitle}>이미 있는 일정</Text>
                {days.map((day) => {
                  const existing = schedulesForDay(items, day);
                  if (existing.length === 0) return null;
                  return (
                    <View key={day} style={styles.dayBlock}>
                      <Text style={styles.dayLabel}>{dayLabel(day)}</Text>
                      {existing.map((item) => (
                        <Text key={item.id} style={styles.existing}>
                          {item.title}
                        </Text>
                      ))}
                    </View>
                  );
                })}
                {days.every((day) => schedulesForDay(items, day).length === 0) ? (
                  <Text style={styles.muted}>다음 주에 아직 일정이 없어요.</Text>
                ) : null}
              </SoftCard>

              {drafts.map((draft, index) => (
                <SoftCard key={`draft-${index}`} style={styles.card}>
                  <Text style={styles.cardTitle}>{`새 일정 ${index + 1}`}</Text>
                  <Text style={styles.label}>날짜</Text>
                  <View style={styles.dayChips}>
                    {days.map((day) => {
                      const active = draft.dayISO === day;
                      return (
                        <Pressable
                          key={`${index}-${day}`}
                          onPress={() => updateDraft(index, { dayISO: day })}
                          style={[styles.dayChip, active && styles.dayChipActive]}
                        >
                          <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                            {dayLabel(day)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.label}>제목</Text>
                  <TextInput
                    onChangeText={(v) => updateDraft(index, { title: v })}
                    placeholder="예: 아침 운동"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                    value={draft.title}
                  />
                  <View style={styles.timeRow}>
                    <View style={styles.timeField}>
                      <Text style={styles.label}>시작</Text>
                      <TextInput
                        onChangeText={(v) => updateDraft(index, { start: v })}
                        placeholder="09:00"
                        placeholderTextColor={colors.textMuted}
                        style={styles.input}
                        value={draft.start}
                      />
                    </View>
                    <View style={styles.timeField}>
                      <Text style={styles.label}>종료</Text>
                      <TextInput
                        onChangeText={(v) => updateDraft(index, { end: v })}
                        placeholder="10:00"
                        placeholderTextColor={colors.textMuted}
                        style={styles.input}
                        value={draft.end}
                      />
                    </View>
                  </View>
                  {drafts.length > 1 ? (
                    <Pressable onPress={() => removeDraft(index)} style={styles.secondaryBtn}>
                      <Text style={styles.secondaryText}>이 줄 삭제</Text>
                    </Pressable>
                  ) : null}
                </SoftCard>
              ))}

              <Pressable
                onPress={() => setDrafts((prev) => [...prev, emptyDraft(range.start)])}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryText}>일정 줄 추가</Text>
              </Pressable>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                disabled={saving}
                onPress={handleSave}
                style={({ pressed }) => [styles.primaryBtn, (pressed || saving) && styles.pressed]}
              >
                <Text style={styles.primaryText}>{saving ? '저장 중…' : '다음 주 일정 저장'}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  header: { gap: 6, marginBottom: 4 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  card: { gap: 8 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: {
    borderRadius: 16,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  timeField: { flex: 1, gap: 4 },
  dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dayChipActive: { backgroundColor: colors.chipActive },
  dayChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  dayChipTextActive: { color: colors.card },
  dayBlock: { gap: 2, marginTop: 4 },
  dayLabel: { color: colors.text, fontWeight: '600', fontSize: 13 },
  existing: { color: colors.textMuted, fontSize: 13 },
  muted: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    marginTop: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.accentBlue,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: colors.card, fontWeight: '800', fontSize: 16 },
  secondaryBtn: {
    borderRadius: radii.card,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  secondaryText: { color: colors.accentBlue, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
