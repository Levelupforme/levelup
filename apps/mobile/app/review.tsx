import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ReviewSummaryCard } from '@/src/components/ReviewSummaryCard';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { schedulesForDay } from '@/src/domain/schedule';
import { POINTS_DAILY_REVIEW, XP_DAILY_REVIEW } from '@/src/domain/xp';
import { parseDayParts } from '@/src/domain/weeklyCheck';
import { useReview } from '@/src/state/ReviewContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii } from '@/src/theme/tokens';

const weekdayNames = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isDayISO(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function koreanDate(dayISO: string) {
  const { date } = parseDayParts(dayISO);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${weekdayNames[date.getDay()]}`;
}

function failureMessage(reason?: string) {
  if (reason === 'already') return '이미 남긴 기록이에요.';
  if (reason === 'not-ready') return '아직 준비가 안 됐어요. 잠시 후 다시 시도해 주세요.';
  return '저장하지 못했어요. 다시 시도해 주세요.';
}

export default function ReviewScreen() {
  const params = useLocalSearchParams<{ day?: string | string[] }>();
  const dayParam = Array.isArray(params.day) ? params.day[0] : params.day;
  const dayISO = isDayISO(dayParam) ? dayParam : localDayISO();
  const { items, ready: scheduleReady } = useSchedule();
  const { ready, state, metricsFor, hasReviewFor, submitDailyReview } = useReview();
  const [memo, setMemo] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const existing = state.reviews.find((review) => review.dayISO === dayISO);
  const reviewed = hasReviewFor(dayISO) && !!existing;
  const metrics = existing?.metrics ?? metricsFor(dayISO);
  const dayCount = useMemo(() => schedulesForDay(items, dayISO).length, [dayISO, items]);
  const loading = !ready || !scheduleReady;

  async function handleSubmit() {
    if (savingRef.current || reviewed) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await submitDailyReview(dayISO, memo);
      if (result.ok) {
        router.back();
        return;
      }
      savingRef.current = false;
      setSaving(false);
      setError(failureMessage(result.reason));
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError('저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <ScreenBackdrop>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.eyebrow}>하루 회고</Text>
            <Text style={styles.title}>{koreanDate(dayISO)}</Text>
            <Text style={styles.subtitle}>계획률, 이행률, 정시율을 확인하고 짧은 메모를 남겨요.</Text>
          </View>

          {loading ? (
            <SoftCard>
              <Text style={styles.muted}>기록을 불러오는 중이에요.</Text>
            </SoftCard>
          ) : (
            <>
              <ReviewSummaryCard metrics={metrics} />
              <Text style={styles.meta}>{`일정 ${dayCount}개`}</Text>
              {reviewed ? (
                <SoftCard style={styles.memoCard}>
                  <Text style={styles.label}>이미 남긴 회고</Text>
                  <Text style={styles.body}>{existing.memo.trim() || '메모 없이 남긴 회고예요.'}</Text>
                </SoftCard>
              ) : (
                <>
                  <SoftCard style={styles.memoCard}>
                    <Text style={styles.label}>메모</Text>
                    <TextInput
                      multiline
                      onChangeText={setMemo}
                      placeholder="오늘 계획대로 살았나요?"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                      textAlignVertical="top"
                      value={memo}
                    />
                  </SoftCard>
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Text style={styles.reward}>{`남기면 XP ${XP_DAILY_REVIEW} · 포인트 ${POINTS_DAILY_REVIEW}`}</Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={handleSubmit}
                    style={({ pressed }) => [styles.submit, (pressed || saving) && styles.submitMuted]}
                  >
                    <Text style={styles.submitText}>{saving ? '남기는 중…' : '회고 남기기'}</Text>
                  </Pressable>
                </>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: 16,
    paddingBottom: 36,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '800',
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  memoCard: {
    gap: 10,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  body: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 16,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    minHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  reward: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  submit: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 16,
  },
  submitMuted: {
    opacity: 0.62,
  },
  submitText: {
    color: colors.card,
    fontSize: 16,
    fontWeight: '800',
  },
});
