import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, shadows } from '@/src/theme/tokens';

export default function AddScheduleScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style={Platform.OS === 'ios' ? 'dark' : 'auto'} />
      <View style={styles.content}>
        <Text style={styles.eyebrow}>새 일정</Text>
        <Text style={styles.title}>일정은 AI 탭에서 만들어요</Text>
        <Text style={styles.subtitle}>말로 시간과 내용을 말하면 부족한 정보만 여쭤본 뒤 초안을 보여 드려요.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AI로 이동"
          onPress={() => router.replace('/(tabs)/assistant')}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
        >
          <Text style={styles.ctaText}>AI로 이동</Text>
        </Pressable>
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
    gap: 12,
    justifyContent: 'center',
    padding: 24,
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
    lineHeight: 37,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 8,
  },
  cta: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 16,
    ...shadows.soft,
  },
  ctaPressed: {
    opacity: 0.62,
  },
  ctaText: {
    color: colors.card,
    fontSize: 16,
    fontWeight: '800',
  },
});
