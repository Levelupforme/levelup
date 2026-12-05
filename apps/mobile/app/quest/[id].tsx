import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import type { GeoSample } from '@/src/domain/gpsDwell';
import {
  QUEST_DEFAULT_STAKE,
  isQuestActive,
  participantSucceeded,
  requiredSuccessfulWeeks,
} from '@/src/domain/quest';
import { useProgress } from '@/src/state/ProgressContext';
import { useQuest } from '@/src/state/QuestContext';
import { colors, radii } from '@/src/theme/tokens';

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mockDwellSamples(place: { lat: number; lng: number }): GeoSample[] {
  const t0 = Date.now() - 16 * 60_000;
  const samples: GeoSample[] = [];
  for (let m = 0; m <= 16; m += 1) {
    samples.push({ lat: place.lat, lng: place.lng, atMs: t0 + m * 60_000 });
  }
  return samples;
}

export default function QuestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useProgress();
  const { state, userId, joinExisting, recordHit, verifyPlaceDwell, settleDue } = useQuest();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const today = localDayISO();

  const quest = useMemo(() => state.quests.find((q) => q.id === id), [state.quests, id]);
  const me = quest?.participants.find((p) => p.userId === userId);
  const needWeeks = quest ? requiredSuccessfulWeeks(quest.startDayISO, quest.endDayISO) : 0;
  const myOk = quest && me ? participantSucceeded(quest, me) : false;

  if (!quest) {
    return (
      <ScreenBackdrop>
        <View style={styles.pad}>
          <Text style={styles.title}>퀘스트를 찾을 수 없어요</Text>
        </View>
      </ScreenBackdrop>
    );
  }

  async function onJoin() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await joinExisting(quest!.id);
      setMessage(
        result.ok
          ? '참가했어요.'
          : result.reason === 'points'
            ? '포인트가 부족해요.'
            : '참가하지 못했어요.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function onCheckin() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await recordHit(quest!.id, today);
      setMessage(result.ok ? '이번 주 인증을 기록했어요.' : '인증하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function onDwell() {
    if (busy || !quest?.place) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await verifyPlaceDwell(quest.id, mockDwellSamples(quest.place), today);
      setMessage(
        result.ok
          ? 'GPS 체류 인증 성공!'
          : result.reason === 'dwell'
            ? '체류 시간이 부족해요.'
            : '인증하지 못했어요.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function onSettle() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await settleDue(addDay(today, 1));
      setMessage('정산을 확인했어요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{quest.kind === 'place' ? '장소형' : '체크리스트'}</Text>
        <Text style={styles.title}>{quest.title}</Text>
        <Text style={styles.sub}>
          {`${quest.startDayISO} ~ ${quest.endDayISO} · 주 ${quest.timesPerWeek}회 · 필요 주 ${needWeeks}`}
        </Text>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>내 진행</Text>
          {me ? (
            <>
              <Text style={styles.meta}>{`스테이크 ${me.stake}P · ${myOk ? '성공 조건 충족' : '진행 중'}`}</Text>
              <Text style={styles.meta}>
                {Object.entries(me.weekHits)
                  .map(([w, n]) => `${w}: ${n}회`)
                  .join(' · ') || '아직 인증 없음'}
              </Text>
            </>
          ) : (
            <Text style={styles.meta}>아직 참가하지 않았어요.</Text>
          )}
          <Text style={styles.meta}>{`보유 포인트 ${profile.points}P`}</Text>
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>참가자</Text>
          {quest.participants.map((p) => (
            <Text key={p.userId} style={styles.meta}>
              {`${p.userId === userId ? '나' : p.userId.slice(0, 8)} · ${p.stake}P`}
            </Text>
          ))}
        </SoftCard>

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <View style={styles.actions}>
          {!me && isQuestActive(quest) ? (
            <Pressable
              onPress={() => void onJoin()}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
            >
              <Text style={styles.btnText}>{`${QUEST_DEFAULT_STAKE}P로 참가`}</Text>
            </Pressable>
          ) : null}

          {me && isQuestActive(quest) && quest.kind === 'checklist' ? (
            <Pressable
              onPress={() => void onCheckin()}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
            >
              <Text style={styles.btnText}>오늘 인증 기록</Text>
            </Pressable>
          ) : null}

          {me && isQuestActive(quest) && quest.kind === 'place' ? (
            <Pressable
              onPress={() => void onDwell()}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
            >
              <Text style={styles.btnText}>GPS 체류 인증 (시뮬)</Text>
            </Pressable>
          ) : null}

          {isQuestActive(quest) ? (
            <Pressable
              onPress={() => void onSettle()}
              style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>종료일 지나면 정산</Text>
            </Pressable>
          ) : null}

          {quest.status === 'settled' && quest.payouts ? (
            <SoftCard style={styles.card}>
              <Text style={styles.cardTitle}>정산 결과</Text>
              {Object.entries(quest.payouts).map(([uid, amount]) => (
                <Text key={uid} style={styles.meta}>
                  {`${uid === userId ? '나' : uid.slice(0, 8)} · +${amount}P`}
                </Text>
              ))}
            </SoftCard>
          ) : null}
        </View>
      </ScrollView>
    </ScreenBackdrop>
  );
}

function addDay(dayISO: string, delta: number): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return localDayISO(dt);
}

const styles = StyleSheet.create({
  pad: { padding: 24 },
  content: { gap: 14, padding: 20, paddingBottom: 120 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  card: { gap: 8 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  message: { color: colors.accentBlue, fontSize: 14, fontWeight: '600' },
  actions: { gap: 10 },
  btn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  btnText: { color: colors.card, fontSize: 16, fontWeight: '700' },
  btnGhost: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  btnGhostText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
