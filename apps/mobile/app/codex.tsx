import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { buildCodex, codexUnlockHints } from '@/src/domain/codex';
import { useProgress } from '@/src/state/ProgressContext';
import { useReview } from '@/src/state/ReviewContext';
import { colors } from '@/src/theme/tokens';

export default function CodexScreen() {
  const { level, profile } = useProgress();
  const { state } = useReview();
  const snap = buildCodex({
    level,
    stickers: profile.stickers,
    longestStreak: profile.streak.longest,
    diaryCount: state.diaries.length,
  });
  const hints = codexUnlockHints(level);

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>도감</Text>
        <Text style={styles.title}>컬렉션</Text>
        <Text style={styles.sub}>스킨·스티커·스트릭·성장일기 아카이브</Text>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>기록</Text>
          <Text style={styles.meta}>{`최장 스트릭 ${snap.longestStreak}일`}</Text>
          <Text style={styles.meta}>{`성장일기 ${snap.diaryCount}편`}</Text>
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>스킨</Text>
          {snap.skins.map((skin) => (
            <View key={skin.id} style={styles.row}>
              <Text style={[styles.rowTitle, !skin.owned && styles.locked]}>
                {skin.owned ? skin.label : `잠김 · ${skin.label}`}
              </Text>
              <Text style={styles.meta}>{`Lv${skin.unlockLevel}`}</Text>
            </View>
          ))}
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>스티커</Text>
          {snap.stickers.map((sticker) => (
            <View key={sticker.id} style={styles.row}>
              <Text style={[styles.rowTitle, !sticker.owned && styles.locked]}>
                {sticker.owned ? sticker.label : `미획득 · ${sticker.label}`}
              </Text>
              <Text style={styles.meta}>{`${sticker.milestone}일`}</Text>
            </View>
          ))}
        </SoftCard>

        {hints.length > 0 ? (
          <SoftCard style={styles.card}>
            <Text style={styles.cardTitle}>다음 해금</Text>
            {hints.map((h) => (
              <Text key={h} style={styles.meta}>
                {h}
              </Text>
            ))}
          </SoftCard>
        ) : null}
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 120 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  card: { gap: 8 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  row: {
    alignItems: 'center',
    borderTopColor: colors.remaining,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  rowTitle: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '600' },
  locked: { color: colors.textMuted, fontWeight: '500' },
});
