import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { extraLineCost, lineCount } from '../domain/growthDiary';
import { colors, radii } from '../theme/tokens';
import { SoftCard } from './SoftCard';

type DiaryVisibility = 'private' | 'public';

const visibilityOptions: { label: string; value: DiaryVisibility }[] = [
  { label: '비공개', value: 'private' },
  { label: '공개', value: 'public' },
];

function costHint(body: string) {
  const lines = lineCount(body);
  const cost = extraLineCost(lines);
  if (cost === 0) return `${lines}줄 · 2줄까지 무료`;
  return `${lines}줄 · 추가 ${cost}포인트`;
}

export function DiaryEditor({
  body,
  visibility,
  onChangeBody,
  onChangeVisibility,
}: {
  body: string;
  visibility: DiaryVisibility;
  onChangeBody: (value: string) => void;
  onChangeVisibility: (value: DiaryVisibility) => void;
}) {
  return (
    <SoftCard style={styles.card}>
      <Text style={styles.label}>일기</Text>
      <TextInput
        multiline
        onChangeText={onChangeBody}
        placeholder="오늘 해낸 일과 느낀 점을 남겨 보세요"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        textAlignVertical="top"
        value={body}
      />
      <View style={styles.segmentRow}>
        {visibilityOptions.map((option) => {
          const selected = visibility === option.value;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option.value}
              onPress={() => onChangeVisibility(option.value)}
              style={[styles.segment, selected && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>{costHint(body)}</Text>
    </SoftCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: 16,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    minHeight: 140,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  segmentRow: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    flexDirection: 'row',
    padding: 5,
  },
  segment: {
    alignItems: 'center',
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 11,
  },
  segmentActive: {
    backgroundColor: colors.accentBlue,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  segmentTextActive: {
    color: colors.card,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
});
