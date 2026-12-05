import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { isQuestActive } from '@/src/domain/quest';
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

export default function QuestListScreen() {
  const { level, applyDemoBoost } = useProgress();
  const { ready, state, settleDue } = useQuest();
  const canJoin = isUnlocked(level, 'quest_join');
  const canCreate = isUnlocked(level, 'quest_create_1');

  useEffect(() => {
    if (ready) void settleDue(localDayISO());
  }, [ready, settleDue]);

  const active = state.quests.filter(isQuestActive);
  const settled = state.quests.filter((q) => q.status === 'settled');

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>퀘스트</Text>
          <Text style={styles.title}>포인트 스테이크</Text>
          <Text style={styles.sub}>
            {canJoin
              ? '참가·인증·정산으로 포인트를 걸고 도전해요.'
              : 'Lv4부터 참가, Lv6부터 개설할 수 있어요.'}
          </Text>
        </View>

        {canCreate ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/quest/new')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>새 퀘스트 개설</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => void applyDemoBoost()}
            style={({ pressed }) => [styles.demoBtn, pressed && styles.pressed]}
          >
            <Text style={styles.demoText}>체험용으로 Lv6·포인트 채우기</Text>
          </Pressable>
        )}

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>진행 중</Text>
          {!ready ? (
            <Text style={styles.empty}>불러오는 중이에요.</Text>
          ) : active.length === 0 ? (
            <Text style={styles.empty}>진행 중인 퀘스트가 없어요.</Text>
          ) : (
            active.map((q) => (
              <Pressable
                key={q.id}
                accessibilityRole="button"
                onPress={() => router.push(`/quest/${q.id}`)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>{q.title}</Text>
                  <Text style={styles.rowMeta}>
                    {`${q.kind === 'place' ? '장소형' : '체크리스트'} · 주 ${q.timesPerWeek}회 · ${q.participants.length}명`}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))
          )}
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>정산 완료</Text>
          {settled.length === 0 ? (
            <Text style={styles.empty}>아직 정산된 퀘스트가 없어요.</Text>
          ) : (
            settled.map((q) => (
              <Pressable
                key={q.id}
                accessibilityRole="button"
                onPress={() => router.push(`/quest/${q.id}`)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>{q.title}</Text>
                  <Text style={styles.rowMeta}>{`종료 ${q.endDayISO}`}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))
          )}
        </SoftCard>
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, padding: 20, paddingBottom: 120 },
  header: { gap: 6, marginBottom: 4 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  primaryText: { color: colors.card, fontSize: 16, fontWeight: '700' },
  demoBtn: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    paddingVertical: 14,
  },
  demoText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  card: { gap: 10 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: 14 },
  row: {
    alignItems: 'center',
    borderTopColor: colors.remaining,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowMeta: { color: colors.textMuted, fontSize: 13 },
  chevron: { color: colors.textMuted, fontSize: 22, fontWeight: '300' },
  pressed: { opacity: 0.85 },
});
