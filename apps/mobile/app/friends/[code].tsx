import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { useFriends } from '@/src/state/FriendContext';
import { colors } from '@/src/theme/tokens';

export default function FriendDetailScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { state, myPublic, myCode } = useFriends();
  const profile =
    state.friends.find((f) => f.code === code) ??
    (code === myCode ? myPublic : null);

  if (!profile) {
    return (
      <ScreenBackdrop>
        <View style={styles.pad}>
          <Text style={styles.title}>친구를 찾을 수 없어요</Text>
        </View>
      </ScreenBackdrop>
    );
  }

  return (
    <ScreenBackdrop>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>{profile.code}</Text>
        <Text style={styles.title}>{profile.displayName}</Text>
        <SoftCard style={styles.card}>
          <Text style={styles.meta}>{`레벨 ${profile.level}`}</Text>
          <Text style={styles.meta}>{`스킨 ${profile.skinId}`}</Text>
          <Text style={styles.cardTitle}>스티커</Text>
          {profile.stickers.length === 0 ? (
            <Text style={styles.meta}>공개된 스티커가 없어요.</Text>
          ) : (
            profile.stickers.map((s) => (
              <Text key={s} style={styles.sticker}>
                {s}
              </Text>
            ))
          )}
        </SoftCard>
      </View>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 24 },
  content: { gap: 12, padding: 20 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600', letterSpacing: 1 },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  card: { gap: 8 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 6 },
  meta: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  sticker: { color: colors.text, fontSize: 15, fontWeight: '600' },
});
