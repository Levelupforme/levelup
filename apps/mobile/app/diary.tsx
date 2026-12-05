import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DiaryEditor } from '@/src/components/DiaryEditor';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { DIARY_RATE_THRESHOLD, extraLineCost, lineCount } from '@/src/domain/growthDiary';
import { XP_DIARY } from '@/src/domain/xp';
import { parseDayParts, weekRangeContaining, weekStartMondayISO } from '@/src/domain/weeklyCheck';
import { useProgress } from '@/src/state/ProgressContext';
import { useReview } from '@/src/state/ReviewContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii } from '@/src/theme/tokens';

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function koreanDay(dayISO: string) {
  const { date } = parseDayParts(dayISO);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function failureMessage(reason?: string) {
  if (reason === 'already') return '이번 주 성장 일기는 이미 남겼어요.';
  if (reason === 'insufficient') return '포인트가 부족해요.';
  if (reason === 'ineligible') return '오늘은 성장 일기를 쓸 수 없어요.';
  if (reason === 'not-ready') return '아직 준비가 안 됐어요. 잠시 후 다시 시도해 주세요.';
  return '저장하지 못했어요. 다시 시도해 주세요.';
}

export default function DiaryScreen() {
  const todayISO = localDayISO();
  const { ready: scheduleReady } = useSchedule();
  const { profile, ready: progressReady } = useProgress();
  const { ready, state, metricsFor, diaryEligibleToday, submitDiary } = useReview();
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  function handleBody(value: string) {
    setBody(value);
    setError('');
  }

  const loading = !ready || !scheduleReady || !progressReady;
  const weekStart = state.diaryWeekStartISO ?? weekStartMondayISO(todayISO);
  const { end } = weekRangeContaining(weekStart);
  const alreadyWritten = state.diaries.some((entry) => entry.dayISO >= weekStart && entry.dayISO <= end);
  const completionRate = metricsFor(todayISO).completionRate;
  const lines = lineCount(body);
  const cost = extraLineCost(lines);

  let blocked = '오늘은 성장 일기를 쓸 수 없어요.';
  if (alreadyWritten) {
    blocked = '이번 주 성장 일기는 이미 남겼어요.';
  } else if (!state.diaryDayISO || todayISO !== state.diaryDayISO) {
    blocked = state.diaryDayISO
      ? `성장 일기는 이번 주 ${koreanDay(state.diaryDayISO)}에만 쓸 수 있어요.`
      : '이번 주 성장 일기 날짜가 아직 없어요.';
  } else if (completionRate < DIARY_RATE_THRESHOLD) {
    blocked = `오늘 이행률이 90% 이상일 때 쓸 수 있어요. 지금은 ${Math.floor(completionRate * 100)}%예요.`;
  }

  async function handleSubmit() {
    if (savingRef.current || !diaryEligibleToday) return;
    if (lines === 0) {
      setError('한 줄은 남겨 주세요.');
      return;
    }
    if (cost > profile.points) {
      setError('포인트가 부족해요.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await submitDiary(body, visibility);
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
            <Text style={styles.eyebrow}>성장 일기</Text>
            <Text style={styles.title}>{loading || diaryEligibleToday ? '오늘의 성장을 남겨요' : '오늘은 일기를 쓸 수 없어요'}</Text>
          </View>

          {loading ? (
            <SoftCard>
              <Text style={styles.muted}>기록을 불러오는 중이에요.</Text>
            </SoftCard>
          ) : diaryEligibleToday ? (
            <>
              <Text style={styles.subtitle}>두 줄까지 무료이고, 그다음 줄부터는 포인트가 들어요.</Text>
              <DiaryEditor
                body={body}
                onChangeBody={handleBody}
                onChangeVisibility={setVisibility}
                visibility={visibility}
              />
              <Text style={styles.meta}>{`보유 포인트 ${profile.points}`}</Text>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Text style={styles.reward}>{`남기면 XP ${XP_DIARY}`}</Text>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={handleSubmit}
                style={({ pressed }) => [styles.submit, (pressed || saving) && styles.submitMuted]}
              >
                <Text style={styles.submitText}>{saving ? '남기는 중…' : '일기 남기기'}</Text>
              </Pressable>
            </>
          ) : (
            <SoftCard style={styles.block}>
              <Text style={styles.body}>{blocked}</Text>
              <Text style={styles.muted}>이행률 90% 이상인 날, 일주일에 한 번 쓸 수 있어요.</Text>
            </SoftCard>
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
  block: {
    gap: 8,
  },
  body: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
  },
  muted: {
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
