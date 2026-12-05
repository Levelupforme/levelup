import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SoftCard } from '@/src/components/SoftCard';
import { colors, radii } from '@/src/theme/tokens';

const assistantGradient = [colors.lavender, colors.peach] as const;

export default function AssistantScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LinearGradient
        colors={assistantGradient}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.background}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>어시스턴트</Text>
          <Text style={styles.title}>일정의 다음 수를 함께 찾아요</Text>
          <Text style={styles.subtitle}>Phase 2에서 루틴 추천과 대화형 조정이 열릴 예정이에요.</Text>
        </View>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>곧 대화형 추천이 도착해요</Text>
          <Text style={styles.cardCopy}>완료 패턴을 보고 내일의 우선순위와 쉬는 시간을 제안할게요.</Text>
        </SoftCard>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  background: {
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
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    color: colors.accentBlue,
    fontSize: 13,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  card: {
    backgroundColor: '#FDFEFF',
    borderColor: colors.peach,
    borderWidth: 1,
    gap: 10,
    padding: 22,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  cardCopy: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
});
