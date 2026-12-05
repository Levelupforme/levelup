import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { UnlockList } from '@/src/components/UnlockList';
import { XpBar } from '@/src/components/XpBar';
import { BOND_WEEKLY_CHECK, POINTS_WEEKLY_CHECK, XP_WEEKLY_CHECK } from '@/src/domain/xp';
import { isSunday, parseDayParts, weekStartMondayISO } from '@/src/domain/weeklyCheck';
import { useProgress } from '@/src/state/ProgressContext';
import { useReview } from '@/src/state/ReviewContext';
import { colors, radii } from '@/src/theme/tokens';

const STICKER_LABELS: Record<string, string> = {
  sticker_spark: '스파크 스티커',
  sticker_flame: '플레임 스티커',
  sticker_moon: '문 스티커',
  sticker_crown: '크라운 스티커',
};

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

function percentText(rate: number) {
  const safe = Number.isFinite(rate) ? Math.max(0, Math.min(1, rate)) : 0;
  return `${Math.round(safe * 100)}%`;
}

function failureMessage(reason?: string) {
  if (reason === 'already') return '이번 주 점검은 이미 남겼어요.';
  if (reason === 'not-sunday') return '주간 점검은 일요일에만 남길 수 있어요.';
  if (reason === 'not-ready') return '아직 준비가 안 됐어요. 잠시 후 다시 시도해 주세요.';
  return '저장하지 못했어요. 다시 시도해 주세요.';
}

export default function StatsScreen() {
  const { level, profile, ready: progressReady, xpProgress } = useProgress();
  const { ready, state, submitWeeklyCheck } = useReview();
  const [weeklyMemo, setWeeklyMemo] = useState('');
  const [weeklyError, setWeeklyError] = useState('');
  const [savingWeekly, setSavingWeekly] = useState(false);
  const savingRef = useRef(false);
  const todayISO = localDayISO();
  const sunday = isSunday(todayISO);
  const weekStart = weekStartMondayISO(todayISO);
  const weekly = state.weeklyChecks.find((check) => check.weekStartISO === weekStart);
  const latestReview = useMemo(
    () => [...state.reviews].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0],
    [state.reviews],
  );
  const recentDiaries = useMemo(
    () => [...state.diaries].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 5),
    [state.diaries],
  );

  async function handleWeeklySubmit() {
    if (savingRef.current || weekly) return;
    savingRef.current = true;
    setSavingWeekly(true);
    setWeeklyError('');
    try {
      const result = await submitWeeklyCheck(weeklyMemo);
      if (!result.ok) setWeeklyError(failureMessage(result.reason));
    } catch {
      setWeeklyError('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      savingRef.current = false;
      setSavingWeekly(false);
    }
  }

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>통계</Text>
          <Text style={styles.title}>성장 기록</Text>
        </View>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>성장</Text>
          <Text style={styles.level}>{`Lv ${level}`}</Text>
          <XpBar
            intoLevel={xpProgress.intoLevel}
            level={level}
            need={xpProgress.need}
            progress={xpProgress.progress}
          />
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{`포인트 ${profile.points}`}</Text>
            <Text style={styles.meta}>{`유착도 ${profile.bond}`}</Text>
          </View>
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>스트릭</Text>
          <View style={styles.streakRow}>
            <View style={styles.streakCell}>
              <Text style={styles.streakValue}>{profile.streak.current}</Text>
              <Text style={styles.streakLabel}>현재</Text>
            </View>
            <View style={styles.streakCell}>
              <Text style={styles.streakValue}>{profile.streak.longest}</Text>
              <Text style={styles.streakLabel}>최장</Text>
            </View>
          </View>
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>회고</Text>
          {!ready ? (
            <Text style={styles.empty}>기록을 불러오는 중이에요.</Text>
          ) : latestReview ? (
            <View style={styles.list}>
              <Text style={styles.itemMeta}>{koreanDay(latestReview.dayISO)}</Text>
              <Text numberOfLines={3} style={styles.snippet}>
                {latestReview.memo.trim() || '메모 없이 남긴 회고예요.'}
              </Text>
            </View>
          ) : (
            <Text style={styles.empty}>아직 회고가 없어요</Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/review')}
            style={({ pressed }) => [styles.linkButton, pressed && styles.linkPressed]}
          >
            <Text style={styles.linkText}>오늘 회고</Text>
          </Pressable>
        </SoftCard>

        {sunday ? (
          <SoftCard style={styles.card}>
            <Text style={styles.cardTitle}>주간 점검</Text>
            {!ready || !progressReady ? (
              <Text style={styles.empty}>기록을 불러오는 중이에요.</Text>
            ) : weekly ? (
              <View style={styles.list}>
                <Text style={styles.snippet}>이번 주 점검을 마쳤어요.</Text>
                <Text style={styles.itemMeta}>
                  {`회고 ${weekly.daysWithReviews}일 · 평균 이행률 ${percentText(weekly.avgCompletionRate)}`}
                </Text>
                <Text style={styles.snippet}>{weekly.memo.trim() || '메모 없이 남긴 점검이에요.'}</Text>
              </View>
            ) : (
              <>
                <Text style={styles.empty}>한 주를 짧게 정리해 보세요.</Text>
                <TextInput
                  multiline
                  onChangeText={setWeeklyMemo}
                  placeholder="이번 주는 어땠나요?"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  textAlignVertical="top"
                  value={weeklyMemo}
                />
                {weeklyError ? <Text style={styles.error}>{weeklyError}</Text> : null}
                <Text style={styles.itemMeta}>
                  {`남기면 XP ${XP_WEEKLY_CHECK} · 포인트 ${POINTS_WEEKLY_CHECK} · 유착도 ${BOND_WEEKLY_CHECK}`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={savingWeekly}
                  onPress={handleWeeklySubmit}
                  style={({ pressed }) => [styles.linkButton, (pressed || savingWeekly) && styles.linkPressed]}
                >
                  <Text style={styles.linkText}>{savingWeekly ? '남기는 중…' : '점검 남기기'}</Text>
                </Pressable>
              </>
            )}
          </SoftCard>
        ) : null}

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>성장 일기</Text>
          {!ready ? (
            <Text style={styles.empty}>기록을 불러오는 중이에요.</Text>
          ) : recentDiaries.length === 0 ? (
            <Text style={styles.empty}>아직 성장 일기가 없어요</Text>
          ) : (
            <View style={styles.list}>
              {recentDiaries.map((entry) => (
                <View key={`${entry.dayISO}-${entry.createdAt}`} style={styles.diaryRow}>
                  <Text style={styles.itemMeta}>
                    {`${koreanDay(entry.dayISO)} · ${entry.visibility === 'public' ? '공개' : '비공개'}`}
                  </Text>
                  <Text numberOfLines={2} style={styles.snippet}>
                    {entry.body.trim() || '내용 없이 남긴 일기예요.'}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>도감</Text>
          {profile.stickers.length === 0 ? (
            <Text style={styles.empty}>아직 스티커가 없어요</Text>
          ) : (
            <View style={styles.list}>
              {profile.stickers.map((id) => (
                <Text key={id} style={styles.sticker}>
                  {STICKER_LABELS[id] ?? id}
                </Text>
              ))}
            </View>
          )}
        </SoftCard>

        <UnlockList level={level} />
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
    gap: 6,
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
  },
  card: {
    gap: 12,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  level: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  streakRow: {
    flexDirection: 'row',
    gap: 12,
  },
  streakCell: {
    flex: 1,
    gap: 4,
  },
  streakValue: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  streakLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  list: {
    gap: 8,
  },
  sticker: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  empty: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  itemMeta: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  snippet: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  },
  diaryRow: {
    gap: 4,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 16,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    minHeight: 96,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  linkButton: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 12,
  },
  linkPressed: {
    opacity: 0.72,
  },
  linkText: {
    color: colors.card,
    fontSize: 15,
    fontWeight: '800',
  },
});
