import { StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { colors } from '@/src/theme/tokens';

const cards = [
  { title: '회고', copy: '완료 흐름과 놓친 일정을 돌아보는 Phase 2+ 카드' },
  { title: '퀘스트', copy: '연속 달성과 주간 목표를 깨우는 Phase 2+ 카드' },
  { title: '도감', copy: '나만의 루틴 배지를 모으는 Phase 2+ 카드' },
];

export default function StatsScreen() {
  return (
    <ScreenBackdrop>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>통계</Text>
          <Text style={styles.title}>성장의 흔적을 쌓는 곳</Text>
          <Text style={styles.subtitle}>Phase 2+에서 회고, 퀘스트, 도감 흐름으로 확장될 예정이에요.</Text>
        </View>

        <View style={styles.cardList}>
          {cards.map((card) => (
            <SoftCard key={card.title} style={styles.card}>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardCopy}>{card.copy}</Text>
            </SoftCard>
          ))}
        </View>
      </View>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: 18,
    paddingBottom: 130,
    paddingHorizontal: 20,
    paddingTop: 8,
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
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  cardList: {
    gap: 12,
  },
  card: {
    gap: 8,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  cardCopy: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
});
