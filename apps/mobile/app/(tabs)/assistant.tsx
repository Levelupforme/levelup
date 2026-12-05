import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { colors, radii, shadows } from '@/src/theme/tokens';

export default function AssistantScreen() {
  return (
    <ScreenBackdrop variant="assistant">
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.botBadge}>
            <Text style={styles.botGlyph}>🤖</Text>
          </View>
          <Text style={styles.title}>AI Assistant</Text>
        </View>

        <View style={styles.thread}>
          <SoftCard style={styles.botBubble}>
            <Text style={styles.bubbleText}>
              오늘 일정을 확인했어요. 비어 있는 저녁 시간에 가벼운 운동을 넣어볼까요?
            </Text>
          </SoftCard>

          <View style={styles.userBubble}>
            <Text style={styles.userBubbleText}>저녁 7시에 운동 넣어줘</Text>
          </View>

          <Text style={styles.analyzing}>● 분석 중...</Text>
        </View>

        <View style={styles.composer}>
          <TextInput
            editable={false}
            placeholder="Message..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <View style={styles.sendButton}>
            <Text style={styles.sendGlyph}>➤</Text>
          </View>
        </View>
      </View>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: 18,
    paddingBottom: 120,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  botBadge: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
    ...shadows.soft,
  },
  botGlyph: {
    fontSize: 18,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  thread: {
    flex: 1,
    gap: 14,
  },
  botBubble: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bubbleText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.chipActive,
    borderRadius: 22,
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  userBubbleText: {
    color: colors.card,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  analyzing: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },
  composer: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    ...shadows.soft,
  },
  input: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendButton: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  sendGlyph: {
    color: colors.card,
    fontSize: 16,
    fontWeight: '700',
  },
});
