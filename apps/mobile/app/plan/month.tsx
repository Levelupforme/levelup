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
  canOpenMonthPlan,
  draftsToCreateInputs,
  emptyDraft,
  monthRangeContaining,
  suggestedMonthDays,
  yearRangeContaining,
  type PlanDraft,
} from '@/src/domain/planSession';
import { useProgress } from '@/src/state/ProgressContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii } from '@/src/theme/tokens';

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function MonthYearPlanScreen() {
  const todayISO = localDayISO();
  const month = useMemo(() => monthRangeContaining(todayISO), [todayISO]);
  const year = useMemo(() => yearRangeContaining(todayISO), [todayISO]);
  const monthDayChips = useMemo(() => suggestedMonthDays(todayISO), [todayISO]);
  const { level } = useProgress();
  const { addMany, ready } = useSchedule();
  const unlocked = canOpenMonthPlan(level);
  const [monthDrafts, setMonthDrafts] = useState<PlanDraft[]>(() => [emptyDraft(month.start)]);
  const [yearDrafts, setYearDrafts] = useState<PlanDraft[]>(() => [emptyDraft(year.start)]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  function updateMonth(index: number, patch: Partial<PlanDraft>) {
    setMonthDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function updateYear(index: number, patch: Partial<PlanDraft>) {
    setYearDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  async function handleSave() {
    if (savingRef.current || !unlocked) return;
    const filled = [...monthDrafts, ...yearDrafts].filter((d) => d.title.trim());
    if (filled.length === 0) {
      setError('월간 또는 연간 목표를 하나 이상 입력해 주세요.');
      return;
    }
    const parsed = draftsToCreateInputs(filled);
    if (!parsed.ok) {
      setError(parsed.error);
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
      setError('저장에 실패했어요. 다시 시도해 주세요.');
    }
  }

  function DraftEditor({
    draft,
    onChange,
    onRemove,
    canRemove,
    title,
    dayChips,
  }: {
    draft: PlanDraft;
    onChange: (patch: Partial<PlanDraft>) => void;
    onRemove?: () => void;
    canRemove?: boolean;
    title: string;
    dayChips?: string[];
  }) {
    return (
      <SoftCard style={styles.card}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.label}>날짜</Text>
        {dayChips && dayChips.length > 0 ? (
          <View style={styles.dayChips}>
            {dayChips.map((day) => {
              const active = draft.dayISO === day;
              return (
                <Pressable
                  key={`${title}-${day}`}
                  onPress={() => onChange({ dayISO: day })}
                  style={[styles.dayChip, active && styles.dayChipActive]}
                >
                  <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>{day.slice(5)}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <TextInput
          onChangeText={(v) => onChange({ dayISO: v.trim() })}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={draft.dayISO}
        />
        <Text style={styles.label}>제목</Text>
        <TextInput
          onChangeText={(v) => onChange({ title: v })}
          placeholder="예: 분기 목표 점검"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={draft.title}
        />
        <View style={styles.timeRow}>
          <View style={styles.timeField}>
            <Text style={styles.label}>시작</Text>
            <TextInput
              onChangeText={(v) => onChange({ start: v })}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={draft.start}
            />
          </View>
          <View style={styles.timeField}>
            <Text style={styles.label}>종료</Text>
            <TextInput
              onChangeText={(v) => onChange({ end: v })}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={draft.end}
            />
          </View>
        </View>
        {canRemove && onRemove ? (
          <Pressable onPress={onRemove} style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>이 줄 삭제</Text>
          </Pressable>
        ) : null}
      </SoftCard>
    );
  }

  return (
    <ScreenBackdrop>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.eyebrow}>월·연 계획 세션</Text>
            <Text style={styles.title}>{`${month.year}년 ${month.month}월 · ${year.year}년`}</Text>
            <Text style={styles.subtitle}>이달 마일스톤과 연간 목표를 일정으로 남겨요.</Text>
          </View>

          {!unlocked ? (
            <SoftCard>
              <Text style={styles.muted}>Lv5부터 월·연 계획 세션을 쓸 수 있어요.</Text>
            </SoftCard>
          ) : !ready ? (
            <SoftCard>
              <Text style={styles.muted}>일정을 불러오는 중이에요.</Text>
            </SoftCard>
          ) : (
            <>
              <Text style={styles.section}>이번 달 ({month.start.slice(5)} ~ {month.end.slice(5)})</Text>
              {monthDrafts.map((draft, index) => (
                <DraftEditor
                  key={`m-${index}`}
                  title={`월간 ${index + 1}`}
                  draft={draft}
                  dayChips={monthDayChips}
                  canRemove={monthDrafts.length > 1}
                  onChange={(patch) => updateMonth(index, patch)}
                  onRemove={() => setMonthDrafts((prev) => prev.filter((_, i) => i !== index))}
                />
              ))}
              <Pressable
                onPress={() => setMonthDrafts((prev) => [...prev, emptyDraft(month.start)])}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryText}>월간 줄 추가</Text>
              </Pressable>

              <Text style={styles.section}>올해 목표</Text>
              {yearDrafts.map((draft, index) => (
                <DraftEditor
                  key={`y-${index}`}
                  title={`연간 ${index + 1}`}
                  draft={draft}
                  canRemove={yearDrafts.length > 1}
                  onChange={(patch) => updateYear(index, patch)}
                  onRemove={() => setYearDrafts((prev) => prev.filter((_, i) => i !== index))}
                />
              ))}
              <Pressable
                onPress={() => setYearDrafts((prev) => [...prev, emptyDraft(year.start)])}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryText}>연간 줄 추가</Text>
              </Pressable>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                disabled={saving}
                onPress={handleSave}
                style={({ pressed }) => [styles.primaryBtn, (pressed || saving) && styles.pressed]}
              >
                <Text style={styles.primaryText}>{saving ? '저장 중…' : '월·연 계획 저장'}</Text>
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
  content: { padding: 20, paddingBottom: 48, gap: 12 },
  header: { gap: 6, marginBottom: 4 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  section: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 8 },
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
  dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  dayChip: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dayChipActive: { backgroundColor: colors.chipActive },
  dayChipText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  dayChipTextActive: { color: colors.card },
  muted: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    marginTop: 8,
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
