import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { colors, radii } from '@/src/theme/tokens';

export default function ChallengeScreen() {
  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>도전</Text>
          <Text style={styles.subtitle}>포인트 스테이크와 GPS 장소 인증으로 목표를 지켜요.</Text>
        </View>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>퀘스트</Text>
          <Text style={styles.empty}>친구와 목표를 걸고 진행 중인 도전을 이어서 볼 수 있어요.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/quest')}
            style={({ pressed }) => [styles.linkButton, pressed && styles.linkPressed]}
          >
            <Text style={styles.linkText}>퀘스트 보기</Text>
          </Pressable>
        </SoftCard>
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
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  card: {
    gap: 12,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  empty: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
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
