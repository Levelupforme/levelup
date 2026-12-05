import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { QUEST_CREATE_FEE, QUEST_DEFAULT_STAKE, QUEST_MAX_DAYS, QUEST_MIN_DAYS } from '@/src/domain/quest';
import { isUnlocked } from '@/src/domain/xp';
import { useProgress } from '@/src/state/ProgressContext';
import { useQuest } from '@/src/state/QuestContext';
import { colors, radii } from '@/src/theme/tokens';

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysISO(dayISO: string, days: number): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return localDayISO(dt);
}

export default function QuestNewScreen() {
  const { level, profile } = useProgress();
  const { createQuest } = useQuest();
  const today = localDayISO();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'checklist' | 'place'>('checklist');
  const [days, setDays] = useState(String(QUEST_MIN_DAYS));
  const [timesPerWeek, setTimesPerWeek] = useState('3');
  const [lat, setLat] = useState('37.5665');
  const [lng, setLng] = useState('126.9780');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canCreate = isUnlocked(level, 'quest_create_1');
  const cost = QUEST_CREATE_FEE + QUEST_DEFAULT_STAKE;
  const endDay = useMemo(() => {
    const n = Math.max(QUEST_MIN_DAYS, Math.min(QUEST_MAX_DAYS, Number(days) || QUEST_MIN_DAYS));
    return addDaysISO(today, n - 1);
  }, [days, today]);

  async function handleCreate() {
    if (busy || !canCreate) return;
    setBusy(true);
    setError('');
    try {
      const result = await createQuest({
        title,
        kind,
        startDayISO: today,
        endDayISO: endDay,
        timesPerWeek: Math.max(1, Math.min(7, Number(timesPerWeek) || 1)),
        place:
          kind === 'place'
            ? {
                lat: Number(lat),
                lng: Number(lng),
                radiusM: 100,
                dwellMinutes: 15,
              }
            : undefined,
      });
      if (!result.ok) {
        const map: Record<string, string> = {
          points: '포인트가 부족해요.',
          'level-or-cap': '레벨 또는 개설 한도를 확인해 주세요.',
          duration: '기간은 7~90일이에요.',
          'place-required': '장소형에는 좌표가 필요해요.',
          'not-ready': '아직 준비가 안 됐어요.',
        };
        setError(map[result.reason ?? ''] ?? '개설하지 못했어요.');
        return;
      }
      router.replace(`/quest/${result.quest!.id}`);
    } finally {
      setBusy(false);
    }
  }

  if (!canCreate) {
    return (
      <ScreenBackdrop>
        <View style={styles.locked}>
          <Text style={styles.title}>Lv6부터 개설할 수 있어요</Text>
          <Text style={styles.sub}>지금은 참가만 가능해요 (Lv4+).</Text>
        </View>
      </ScreenBackdrop>
    );
  }

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>퀘스트 개설</Text>
        <Text style={styles.sub}>{`개설비 ${QUEST_CREATE_FEE} + 스테이크 ${QUEST_DEFAULT_STAKE} = ${cost}P (보유 ${profile.points}P)`}</Text>

        <SoftCard style={styles.card}>
          <Text style={styles.label}>제목</Text>
          <TextInput
            onChangeText={setTitle}
            placeholder="예: 주 3회 운동"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={title}
          />

          <Text style={styles.label}>유형</Text>
          <View style={styles.seg}>
            {(['checklist', 'place'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[styles.segItem, kind === k && styles.segOn]}
              >
                <Text style={[styles.segText, kind === k && styles.segTextOn]}>
                  {k === 'checklist' ? '체크리스트' : '장소형'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>기간 (일)</Text>
          <TextInput
            keyboardType="number-pad"
            onChangeText={setDays}
            style={styles.input}
            value={days}
          />
          <Text style={styles.hint}>{`${today} → ${endDay}`}</Text>

          <Text style={styles.label}>주당 목표 횟수</Text>
          <TextInput
            keyboardType="number-pad"
            onChangeText={setTimesPerWeek}
            style={styles.input}
            value={timesPerWeek}
          />

          {kind === 'place' ? (
            <>
              <Text style={styles.label}>위도 / 경도</Text>
              <View style={styles.row}>
                <TextInput onChangeText={setLat} style={[styles.input, styles.half]} value={lat} />
                <TextInput onChangeText={setLng} style={[styles.input, styles.half]} value={lng} />
              </View>
              <Text style={styles.hint}>반경 100m · 체류 15분</Text>
            </>
          ) : null}
        </SoftCard>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void handleCreate()}
          style={({ pressed }) => [styles.primaryBtn, (pressed || busy) && styles.pressed]}
        >
          <Text style={styles.primaryText}>{busy ? '개설 중…' : `${cost}P로 개설`}</Text>
        </Pressable>
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 60 },
  locked: { gap: 8, padding: 24 },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  card: { gap: 10 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 4 },
  input: {
    backgroundColor: colors.background,
    borderRadius: radii.card,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  hint: { color: colors.textMuted, fontSize: 12 },
  seg: { flexDirection: 'row', gap: 8 },
  segItem: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 10,
  },
  segOn: { backgroundColor: colors.text },
  segText: { color: colors.textMuted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  segTextOn: { color: colors.card },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  error: { color: '#C45C5C', fontSize: 14 },
  primaryBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  primaryText: { color: colors.card, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
