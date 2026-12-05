import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SoftCard } from '@/src/components/SoftCard';
import { colors } from '@/src/theme/tokens';

const cards = [
  { title: '회고', copy: '완료 흐름과 놓친 일정을 돌아보는 Phase 2+ 카드' },
  { title: '퀘스트', copy: '연속 달성과 주간 목표를 깨우는 Phase 2+ 카드' },
  { title: '도감', copy: '나만의 루틴 배지를 모으는 Phase 2+ 카드' },
];

export default function StatsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    flex: 1,
    gap: 24,
    paddingBottom: 116,
    paddingHorizontal: 20,
    paddingTop: 16,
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
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  cardList: {
    gap: 14,
  },
  card: {
    gap: 8,
    padding: 20,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  cardCopy: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
});
