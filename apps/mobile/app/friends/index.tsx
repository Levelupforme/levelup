import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { isUnlocked } from '@/src/domain/xp';
import { useFriends } from '@/src/state/FriendContext';
import { useProgress } from '@/src/state/ProgressContext';
import { colors, radii } from '@/src/theme/tokens';

export default function FriendsScreen() {
  const { level, applyDemoBoost } = useProgress();
  const { ready, state, myCode, addFriendByCode, removeFriend } = useFriends();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const canInvite = isUnlocked(level, 'friend_invite');

  async function onAdd() {
    const result = await addFriendByCode(code);
    if (!result.ok) {
      const map: Record<string, string> = {
        invalid: '초대 코드 형식이 아니에요.',
        self: '내 코드는 추가할 수 없어요.',
        exists: '이미 추가된 친구예요.',
      };
      setMessage(map[result.reason ?? ''] ?? '추가하지 못했어요.');
      return;
    }
    setCode('');
    setMessage(`${result.profile?.displayName ?? '친구'}를 추가했어요.`);
  }

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>친구</Text>
        <Text style={styles.title}>프로필 열람</Text>
        <Text style={styles.sub}>초대 코드로 친구를 추가하고 대표 스킨·스티커를 봐요.</Text>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>내 초대 코드</Text>
          <Text style={styles.code}>{myCode}</Text>
          {!canInvite ? (
            <>
              <Text style={styles.meta}>친구 초대는 Lv9부터예요.</Text>
              <Pressable
                onPress={() => void applyDemoBoost()}
                style={({ pressed }) => [styles.demoBtn, pressed && styles.pressed]}
              >
                <Text style={styles.demoText}>체험용으로 Lv9·포인트 채우기</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.meta}>코드를 공유하면 친구가 나를 추가할 수 있어요.</Text>
          )}
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>코드로 추가</Text>
          <TextInput
            autoCapitalize="characters"
            onChangeText={setCode}
            placeholder="ABCD2345"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={code}
          />
          <Pressable
            onPress={() => void onAdd()}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>친구 추가</Text>
          </Pressable>
          {message ? <Text style={styles.message}>{message}</Text> : null}
        </SoftCard>

        <SoftCard style={styles.card}>
          <Text style={styles.cardTitle}>친구 목록</Text>
          {!ready ? (
            <Text style={styles.meta}>불러오는 중…</Text>
          ) : state.friends.length === 0 ? (
            <Text style={styles.meta}>아직 친구가 없어요.</Text>
          ) : (
            state.friends.map((f) => (
              <View key={f.code} style={styles.row}>
                <Pressable
                  onPress={() => router.push(`/friends/${f.code}`)}
                  style={styles.rowBody}
                >
                  <Text style={styles.rowTitle}>{f.displayName}</Text>
                  <Text style={styles.meta}>{`Lv ${f.level} · ${f.code}`}</Text>
                </Pressable>
                <Pressable onPress={() => void removeFriend(f.code)}>
                  <Text style={styles.remove}>삭제</Text>
                </Pressable>
              </View>
            ))
          )}
        </SoftCard>
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 120 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  card: { gap: 10 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  code: { color: colors.accentBlue, fontSize: 28, fontWeight: '800', letterSpacing: 2 },
  meta: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  input: {
    backgroundColor: colors.background,
    borderRadius: radii.card,
    color: colors.text,
    fontSize: 16,
    letterSpacing: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 12,
  },
  primaryText: { color: colors.card, fontSize: 15, fontWeight: '700' },
  demoBtn: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingVertical: 12,
  },
  demoText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  message: { color: colors.accentBlue, fontSize: 13, fontWeight: '600' },
  row: {
    alignItems: 'center',
    borderTopColor: colors.remaining,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 10,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  remove: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
