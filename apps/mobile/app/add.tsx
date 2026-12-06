import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { LIFE_THEMES, classifyTheme, themeLabel, type LifeTheme } from '@/src/domain/lifeTheme';
import { ScheduleKind } from '@/src/domain/schedule';
import { findConflicts, summarizeConflicts } from '@/src/domain/scheduleConflict';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

const kindOptions: { label: string; value: ScheduleKind }[] = [
  { label: '일정', value: 'event' },
  { label: '할 일', value: 'task' },
];

const categoryOptions: { label: string; value: LifeTheme }[] = LIFE_THEMES.map((value) => ({
  label: themeLabel(value),
  value,
}));

function minutesFromTime(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function dateForTime(dayISO: string, value: string) {
  const [year, month, day] = dayISO.split('-').map(Number);
  const [hour, minute] = value.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isDayISO(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export default function AddScheduleScreen() {
  const { add, items } = useSchedule();
  const params = useLocalSearchParams<{ day?: string | string[] }>();
  const dayParam = Array.isArray(params.day) ? params.day[0] : params.day;
  const targetDay = isDayISO(dayParam) ? dayParam : localDayISO();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ScheduleKind>('event');
  const [category, setCategory] = useState<LifeTheme>('life');
  const [themeLocked, setThemeLocked] = useState(false);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [error, setError] = useState('');
  const [forceConflict, setForceConflict] = useState(false);

  function setStartSafe(value: string) {
    setForceConflict(false);
    setStart(value);
  }
  function setEndSafe(value: string) {
    setForceConflict(false);
    setEnd(value);
  }
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const canSave = useMemo(() => title.trim().length > 0 && !saving, [title, saving]);

  function onTitleChange(next: string) {
    setTitle(next);
    setForceConflict(false);
    if (!themeLocked) setCategory(classifyTheme(next));
  }

  async function handleSave() {
    if (savingRef.current) return;

    const trimmedTitle = title.trim();
    const startMinutes = minutesFromTime(start);
    const endMinutes = minutesFromTime(end);

    if (!trimmedTitle) {
      setError('제목을 입력해 주세요.');
      return;
    }

    if (startMinutes === null || endMinutes === null) {
      setError('시간은 09:00 형식으로 입력해 주세요.');
      return;
    }

    if (endMinutes <= startMinutes) {
      setError('종료 시간은 시작 시간보다 늦어야 해요.');
      return;
    }

    const startsAt = dateForTime(targetDay, start).toISOString();
    const endsAt = dateForTime(targetDay, end).toISOString();
    const conflicts = findConflicts(items, { startsAt, endsAt });
    if (conflicts.length > 0 && !forceConflict) {
      setError(`${summarizeConflicts(conflicts)} 한 번 더 누르면 그대로 저장해요.`);
      setForceConflict(true);
      return;
    }

    setError('');
    savingRef.current = true;
    setSaving(true);
    try {
      await add({
        title: trimmedTitle,
        kind,
        category,
        startsAt,
        endsAt,
      });
      router.back();
    } catch {
      savingRef.current = false;
      setSaving(false);
      setForceConflict(false);
      setError('저장에 실패했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style={Platform.OS === 'ios' ? 'dark' : 'auto'} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.eyebrow}>새 일정</Text>
            <Text style={styles.title}>오늘을 채울 일정을 추가해요</Text>
            <Text style={styles.subtitle}>선택된 날짜: {targetDay}</Text>
          </View>

          <View style={styles.formCard}>
            <View style={styles.field}>
              <Text style={styles.label}>제목</Text>
              <TextInput
                autoFocus
                onChangeText={onTitleChange}
                placeholder="예: 아침 운동"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                value={title}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>종류</Text>
              <View style={styles.segmentRow}>
                {kindOptions.map((option) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: kind === option.value }}
                    key={option.value}
                    onPress={() => setKind(option.value)}
                    style={[styles.segment, kind === option.value && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, kind === option.value && styles.segmentTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>테마 {themeLocked ? '' : '(제목으로 자동 판정)'}</Text>
              <View style={[styles.segmentRow, styles.themeWrap]}>
                {categoryOptions.map((option) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === option.value }}
                    key={option.value}
                    onPress={() => {
                      setThemeLocked(true);
                      setCategory(option.value);
                    }}
                    style={[styles.segment, styles.themeChip, category === option.value && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, category === option.value && styles.segmentTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.timeRow}>
              <View style={[styles.field, styles.timeField]}>
                <Text style={styles.label}>시작</Text>
                <TextInput
                  inputMode="numeric"
                  onChangeText={setStartSafe}
                  placeholder="09:00"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={start}
                />
              </View>
              <View style={[styles.field, styles.timeField]}>
                <Text style={styles.label}>종료</Text>
                <TextInput
                  inputMode="numeric"
                  onChangeText={setEndSafe}
                  placeholder="10:00"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={end}
                />
              </View>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancelButton}>
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!canSave}
              onPress={handleSave}
              style={({ pressed }) => [styles.saveButton, (!canSave || pressed || saving) && styles.saveButtonMuted]}
            >
              <Text style={styles.saveText}>저장</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  keyboard: {
    flex: 1,
  },
  content: {
    gap: 20,
    padding: 20,
  },
  header: {
    gap: 8,
  },
  eyebrow: {
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '800',
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 37,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    gap: 18,
    padding: 18,
    ...shadows.soft,
  },
  field: {
    gap: 8,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 16,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    minHeight: 52,
    paddingHorizontal: 14,
  },
  segmentRow: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    flexDirection: 'row',
    padding: 5,
  },
  themeWrap: {
    flexWrap: 'wrap',
    gap: 6,
  },
  themeChip: {
    flexGrow: 0,
    minWidth: 56,
    paddingHorizontal: 10,
  },
  segment: {
    alignItems: 'center',
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 11,
  },
  segmentActive: {
    backgroundColor: colors.accentBlue,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  segmentTextActive: {
    color: colors.card,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeField: {
    flex: 1,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 16,
  },
  cancelText: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: '800',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 16,
  },
  saveButtonMuted: {
    opacity: 0.62,
  },
  saveText: {
    color: colors.card,
    fontSize: 16,
    fontWeight: '800',
  },
});
