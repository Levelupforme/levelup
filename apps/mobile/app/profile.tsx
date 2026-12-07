import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { useFriends } from '@/src/state/FriendContext';
import { usePrivacy } from '@/src/state/PrivacyContext';
import { useProgress } from '@/src/state/ProgressContext';
import type { SavedPlace, SavedPlaceLabel } from '@/src/storage/privacyStore';
import { colors, radii } from '@/src/theme/tokens';

const PLACE_LABELS: { value: SavedPlaceLabel; text: string }[] = [
  { value: 'home', text: '집' },
  { value: 'work', text: '회사' },
  { value: 'church', text: '교회' },
  { value: 'gym', text: '헬스장' },
  { value: 'custom', text: '직접' },
];

function labelText(label: SavedPlaceLabel) {
  return PLACE_LABELS.find((item) => item.value === label)?.text ?? label;
}

export default function ProfileScreen() {
  const { profile, level, setDisplayName } = useProgress();
  const { myCode, publishMyProfile } = useFriends();
  const { ready: privacyReady, sensitiveEnabled, places, setSensitiveEnabled, upsertPlace, removePlace } =
    usePrivacy();
  const [name, setName] = useState(profile.displayName);
  const [saved, setSaved] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>();
  const [placeLabel, setPlaceLabel] = useState<SavedPlaceLabel>('home');
  const [placeName, setPlaceName] = useState('');
  const [placeAddress, setPlaceAddress] = useState('');
  const [placeSaved, setPlaceSaved] = useState('');

  async function onSave() {
    await setDisplayName(name);
    await publishMyProfile();
    setSaved('저장했어요.');
  }

  function resetPlaceForm() {
    setEditingId(undefined);
    setPlaceLabel('home');
    setPlaceName('');
    setPlaceAddress('');
  }

  function startEdit(place: SavedPlace) {
    setEditingId(place.id);
    setPlaceLabel(place.label);
    setPlaceName(place.name);
    setPlaceAddress(place.address);
    setPlaceSaved('');
  }

  async function onSavePlace() {
    await upsertPlace({
      id: editingId,
      label: placeLabel,
      name: placeName.trim(),
      address: placeAddress.trim(),
    });
    setPlaceSaved('장소를 저장했어요.');
    resetPlaceForm();
  }

  async function onDeletePlace(id: string) {
    await removePlace(id);
    if (editingId === id) resetPlaceForm();
    setPlaceSaved('장소를 삭제했어요.');
  }

  return (
    <ScreenBackdrop>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        <SoftCard style={styles.card}>
          <Text style={styles.sectionTitle}>민감정보</Text>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.label}>개인화용 민감정보</Text>
              <Text style={styles.meta}>주소·이동거리 기반 추천</Text>
            </View>
            <Switch
              disabled={!privacyReady}
              onValueChange={(enabled) => void setSensitiveEnabled(enabled)}
              thumbColor={colors.card}
              trackColor={{ false: colors.remaining, true: colors.accentBlue }}
              value={sensitiveEnabled}
            />
          </View>
          {!sensitiveEnabled ? (
            <Text style={styles.hint}>
              OFF면 장소 개인화 질문과 이동 힌트를 쓰지 않아요. 저장된 주소는 보관됩니다.
            </Text>
          ) : null}
        </SoftCard>

        {sensitiveEnabled ? (
          <SoftCard style={styles.card}>
            <Text style={styles.sectionTitle}>자주 가는 장소</Text>
            {places.length === 0 ? (
              <Text style={styles.meta}>아직 저장된 장소가 없어요.</Text>
            ) : (
              places.map((place) => (
                <View key={place.id} style={styles.placeRow}>
                  <Pressable
                    onPress={() => startEdit(place)}
                    style={({ pressed }) => [styles.placeBody, pressed && styles.pressed]}
                  >
                    <Text style={styles.placeTitle}>
                      {place.name || labelText(place.label)}
                      <Text style={styles.placeBadge}>{`  ${labelText(place.label)}`}</Text>
                    </Text>
                    <Text style={styles.meta}>{place.address || '주소 없음'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void onDeletePlace(place.id)}
                    style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.deleteText}>삭제</Text>
                  </Pressable>
                </View>
              ))
            )}

            <Text style={styles.label}>{editingId ? '장소 수정' : '장소 추가'}</Text>
            <View style={styles.chips}>
              {PLACE_LABELS.map((item) => {
                const active = placeLabel === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => setPlaceLabel(item.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.text}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              onChangeText={setPlaceName}
              placeholder="이름"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={placeName}
            />
            <TextInput
              onChangeText={setPlaceAddress}
              placeholder="주소"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={placeAddress}
            />
            <Pressable
              onPress={() => void onSavePlace()}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
            >
              <Text style={styles.btnText}>{editingId ? '수정 저장' : '저장'}</Text>
            </Pressable>
            {editingId ? (
              <Pressable
                onPress={resetPlaceForm}
                style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
              >
                <Text style={styles.ghostText}>새 장소로 돌아가기</Text>
              </Pressable>
            ) : null}
            {placeSaved ? <Text style={styles.saved}>{placeSaved}</Text> : null}
          </SoftCard>
        ) : null}
      </ScrollView>
    </ScreenBackdrop>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, padding: 20, paddingBottom: 40 },
  eyebrow: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '700' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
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
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  toggleRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  toggleCopy: { flex: 1, gap: 4 },
  btn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 12,
  },
  btnText: { color: colors.card, fontSize: 15, fontWeight: '700' },
  ghostBtn: { alignItems: 'center', paddingVertical: 4 },
  ghostText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  saved: { color: colors.accentBlue, fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.85 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: colors.chipActive },
  chipText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.card },
  placeRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  placeBody: { flex: 1, gap: 2 },
  placeTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  placeBadge: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  deleteBtn: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deleteText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
});
