import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { UnlockList } from '@/src/components/UnlockList';
import { XpBar } from '@/src/components/XpBar';
import { useProgress } from '@/src/state/ProgressContext';
import { colors } from '@/src/theme/tokens';

const STICKER_LABELS: Record<string, string> = {
  sticker_spark: '스파크 스티커',
  sticker_flame: '플레임 스티커',
  sticker_moon: '문 스티커',
  sticker_crown: '크라운 스티커',
};

export default function StatsScreen() {
  const { level, profile, xpProgress } = useProgress();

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
});
