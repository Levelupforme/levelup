import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { useFriends } from '@/src/state/FriendContext';
import { useProgress } from '@/src/state/ProgressContext';
import { colors, radii } from '@/src/theme/tokens';

export default function ProfileScreen() {
  const { profile, level, setDisplayName } = useProgress();
  const { myCode, publishMyProfile } = useFriends();
  const [name, setName] = useState(profile.displayName);
  const [saved, setSaved] = useState('');

  async function onSave() {
    await setDisplayName(name);
    await publishMyProfile();
    setSaved('저장했어요.');
  }

  return (
    <ScreenBackdrop>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>프로필</Text>
        <Text style={styles.title}>기본 정보</Text>

        <SoftCard style={styles.card}>
          <Text style={styles.label}>표시 이름</Text>
          <TextInput
            maxLength={20}
            onChangeText={setName}
            placeholder="친구"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={name}
          />
          <Text style={styles.meta}>{`Lv ${level} · 초대 코드 ${myCode}`}</Text>
          <Pressable
            onPress={() => void onSave()}
            style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
          >
            <Text style={styles.btnText}>저장</Text>
          </Pressable>
          {saved ? <Text style={styles.saved}>{saved}</Text> : null}
        </SoftCard>
      </View>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  card: { gap: 10 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: colors.background,
    borderRadius: radii.card,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  meta: { color: colors.textMuted, fontSize: 13 },
  btn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 12,
  },
  btnText: { color: colors.card, fontSize: 15, fontWeight: '700' },
  saved: { color: colors.accentBlue, fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
