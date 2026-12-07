import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { parseAssistantIntent, type AssistantIntent } from '@/src/domain/assistantIntent';
import {
  buildAssistantReply,
  type AssistantNavigate,
  type AssistantProposal,
} from '@/src/domain/assistantReply';
import { LIFE_THEMES, themeLabel, type LifeTheme } from '@/src/domain/lifeTheme';
import {
  applyInterviewAnswer,
  buildConfirmDraft,
  missingInterviewQuestions,
  parseScheduleUtterance,
  slotsToCreateInput,
  type InterviewQuestion,
  type ScheduleDraftSlots,
} from '@/src/domain/scheduleDraft';
import { usePrivacy } from '@/src/state/PrivacyContext';
import { useReview } from '@/src/state/ReviewContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

const WELCOME_TEXT =
  'AI로 일정 만들기\n예: "11시 운동", "11시 민수랑 헬스장에서 운동하기"\n부족한 정보만 여쭤본 뒤 초안을 보여 드려요. 확정하기 전에는 일정에 넣지 않아요.\n오늘 일정·이번 주 테마·빈 시간도 물어볼 수 있어요.';

const CREATE_HINT = /운동|약속|미팅|넣어|추가/;

type ChatMessage = {
  id: string;
  role: 'bot' | 'user';
  text: string;
  proposal?: AssistantProposal;
  navigate?: AssistantNavigate;
  proposalDone?: boolean;
};

type DraftSession =
  | { phase: 'idle' }
  | { phase: 'interview'; slots: ScheduleDraftSlots; current: InterviewQuestion }
  | {
      phase: 'confirm';
      slots: ScheduleDraftSlots;
      travelHint: string | null;
      editing: boolean;
    };

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function newId() {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isLookupIntent(type: AssistantIntent['type']): boolean {
  return type !== 'unknown' && type !== 'add_event';
}

function shouldStartDraftSession(text: string, dayISO: string): boolean {
  const slots = parseScheduleUtterance(text, dayISO);
  if (slots.startHM) return true;
  const intent = parseAssistantIntent(text);
  if (isLookupIntent(intent.type)) return false;
  return CREATE_HINT.test(text);
}

function homeLabelOf(
  places: { label: string; name: string }[],
): string {
  const home = places.find((place) => place.label === 'home' && place.name.trim());
  return home?.name.trim() || '집';
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function formatDraftTime(slots: ScheduleDraftSlots): string {
  const start = slots.startHM ?? '09:00';
  const end = slots.endHM ?? '';
  return end ? `${slots.dayISO} ${start}–${end}` : `${slots.dayISO} ${start}`;
}

function confirmIntro(): string {
  return '초안이에요. 테마를 바꾸거나 수정한 뒤, 확정하면 오늘 일정에 넣어요.';
}

export default function AssistantScreen() {
  const { items, add } = useSchedule();
  const { state: reviewState } = useReview();
  const { sensitiveEnabled, places } = usePrivacy();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<DraftSession>({ phase: 'idle' });
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: WELCOME_TEXT,
    },
  ]);
  const scrollRef = useRef<ScrollView>(null);
  const dayISO = localDayISO();
  const homeLabel = homeLabelOf(places);

  const ctx = useMemo(
    () => ({ dayISO, items, reviews: reviewState.reviews }),
    [dayISO, items, reviewState.reviews],
  );

  function pushBot(text: string, extra?: Partial<ChatMessage>) {
    setMessages((prev) => [...prev, { id: newId(), role: 'bot', text, ...extra }]);
  }

  function enterDraftFromUtterance(text: string) {
    const slots = parseScheduleUtterance(text, dayISO);
    const missing = missingInterviewQuestions(slots, { sensitiveEnabled });
    if (missing[0]) {
      setSession({ phase: 'interview', slots, current: missing[0] });
      pushBot(missing[0].prompt);
      return;
    }
    const confirm = buildConfirmDraft(slots, { sensitiveEnabled, homeLabel });
    setSession({
      phase: 'confirm',
      slots: confirm.slots,
      travelHint: confirm.travelHint,
      editing: false,
    });
    pushBot(confirmIntro());
  }

  function answerInterview(text: string, current: Extract<DraftSession, { phase: 'interview' }>) {
    const nextSlots = applyInterviewAnswer(current.slots, current.current.id, text);
    const missing = missingInterviewQuestions(nextSlots, { sensitiveEnabled });
    if (missing[0]) {
      setSession({ phase: 'interview', slots: nextSlots, current: missing[0] });
      pushBot(missing[0].prompt);
      return;
    }
    const confirm = buildConfirmDraft(nextSlots, { sensitiveEnabled, homeLabel });
    setSession({
      phase: 'confirm',
      slots: confirm.slots,
      travelHint: confirm.travelHint,
      editing: false,
    });
    pushBot(confirmIntro());
  }

  function replyWithQuery(text: string) {
    const intent = parseAssistantIntent(text);
    const reply = buildAssistantReply(intent, ctx);
    pushBot(reply.text, { proposal: reply.proposal, navigate: reply.navigate });
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setDraft('');
    setMessages((prev) => [...prev, { id: newId(), role: 'user', text }]);
    try {
      if (session.phase === 'interview') {
        answerInterview(text, session);
        return;
      }
      if (shouldStartDraftSession(text, dayISO)) {
        enterDraftFromUtterance(text);
        return;
      }
      replyWithQuery(text);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }

  function patchConfirm(patch: Partial<ScheduleDraftSlots>) {
    setSession((prev) => {
      if (prev.phase !== 'confirm') return prev;
      const slots = { ...prev.slots, ...patch };
      const confirm = buildConfirmDraft(slots, { sensitiveEnabled, homeLabel });
      return { ...prev, slots: confirm.slots, travelHint: confirm.travelHint };
    });
  }

  async function confirmDraft() {
    if (session.phase !== 'confirm' || busy) return;
    setBusy(true);
    try {
      const slots = session.slots;
      const input = slotsToCreateInput(slots);
      await add({
        ...input,
        place: slots.place ?? input.place,
        people: slots.people ?? input.people,
        notes: slots.notes ?? input.notes,
      });
      setSession({ phase: 'idle' });
      pushBot(`추가했어요: ${input.title}`);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }

  async function confirmProposal(messageId: string, proposal: AssistantProposal) {
    await add({
      title: proposal.title,
      kind: proposal.kind,
      category: proposal.category,
      startsAt: proposal.startsAt,
      endsAt: proposal.endsAt,
    });
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, proposalDone: true, text: `${m.text}\n\n추가했어요: ${proposal.title}` }
          : m,
      ),
    );
  }

  return (
    <ScreenBackdrop variant="assistant">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
        keyboardVerticalOffset={12}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.botBadge}>
              <Text style={styles.botGlyph}>✦</Text>
            </View>
            <Text style={styles.title}>AI로 일정 만들기</Text>
          </View>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.thread}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((m) =>
              m.role === 'bot' ? (
                <SoftCard key={m.id} style={styles.botBubble}>
                  <Text style={styles.bubbleText}>{m.text}</Text>
                  {m.proposal && !m.proposalDone ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void confirmProposal(m.id, m.proposal!)}
                      style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.confirmText}>확인 · 일정 추가</Text>
                    </Pressable>
                  ) : null}
                  {m.navigate ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push(m.navigate!)}
                      style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.confirmText}>
                        {m.navigate === '/plan/week' ? '주간 계획 열기' : '월·연 계획 열기'}
                      </Text>
                    </Pressable>
                  ) : null}
                </SoftCard>
              ) : (
                <View key={m.id} style={styles.userBubble}>
                  <Text style={styles.userBubbleText}>{m.text}</Text>
                </View>
              ),
            )}
            {session.phase === 'confirm' ? (
              <ConfirmDraftCard
                editing={session.editing}
                onChangeTheme={(theme) => patchConfirm({ theme })}
                onConfirm={() => void confirmDraft()}
                onPatch={patchConfirm}
                onToggleEdit={() =>
                  setSession((prev) =>
                    prev.phase === 'confirm' ? { ...prev, editing: !prev.editing } : prev,
                  )
                }
                slots={session.slots}
                travelHint={session.travelHint}
              />
            ) : null}
            {busy ? <Text style={styles.analyzing}>● 생각 중...</Text> : null}
          </ScrollView>

          <View style={styles.composer}>
            <TextInput
              onChangeText={setDraft}
              onSubmitEditing={() => void send()}
              placeholder="예: 11시 운동"
              placeholderTextColor={colors.textMuted}
              returnKeyType="send"
              style={styles.input}
              value={draft}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => void send()}
              style={({ pressed }) => [styles.sendButton, pressed && styles.pressed]}
            >
              <Text style={styles.sendGlyph}>➤</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ScreenBackdrop>
  );
}

function ConfirmDraftCard({
  slots,
  travelHint,
  editing,
  onToggleEdit,
  onChangeTheme,
  onPatch,
  onConfirm,
}: {
  slots: ScheduleDraftSlots;
  travelHint: string | null;
  editing: boolean;
  onToggleEdit: () => void;
  onChangeTheme: (theme: LifeTheme) => void;
  onPatch: (patch: Partial<ScheduleDraftSlots>) => void;
  onConfirm: () => void;
}) {
  const showPeople = editing || Boolean(slots.people);
  const showNotes = editing || Boolean(slots.notes);

  return (
    <SoftCard style={styles.botBubble}>
      <Text style={styles.cardEyebrow}>초안</Text>
      {editing ? (
        <View style={styles.editBlock}>
          <Field label="제목" onChangeText={(title) => onPatch({ title })} value={slots.title} />
          <Field
            label="시작"
            onChangeText={(startHM) => onPatch({ startHM: blankToNull(startHM) })}
            value={slots.startHM ?? ''}
          />
          <Field
            label="종료"
            onChangeText={(endHM) => onPatch({ endHM: blankToNull(endHM) })}
            value={slots.endHM ?? ''}
          />
          <Field
            label="장소"
            onChangeText={(place) => onPatch({ place: blankToNull(place) })}
            value={slots.place ?? ''}
          />
          {showPeople ? (
            <Field
              label="사람"
              onChangeText={(people) => onPatch({ people: blankToNull(people) })}
              value={slots.people ?? ''}
            />
          ) : null}
          {showNotes ? (
            <Field
              label="기타"
              onChangeText={(notes) => onPatch({ notes: blankToNull(notes) })}
              value={slots.notes ?? ''}
            />
          ) : null}
        </View>
      ) : (
        <View style={styles.summaryBlock}>
          <Text style={styles.bubbleText}>제목  {slots.title}</Text>
          <Text style={styles.bubbleText}>시간  {formatDraftTime(slots)}</Text>
          <Text style={styles.bubbleText}>장소  {slots.place || '없음'}</Text>
          {showPeople ? <Text style={styles.bubbleText}>사람  {slots.people}</Text> : null}
          {showNotes ? <Text style={styles.bubbleText}>기타  {slots.notes}</Text> : null}
        </View>
      )}

      <Text style={styles.chipLabel}>테마</Text>
      <View style={styles.themeRow}>
        {LIFE_THEMES.map((theme) => {
          const active = slots.theme === theme;
          return (
            <Pressable
              key={theme}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChangeTheme(theme)}
              style={[styles.themeChip, active && styles.themeChipActive]}
            >
              <Text style={[styles.themeChipText, active && styles.themeChipTextActive]}>
                {themeLabel(theme)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {travelHint ? <Text style={styles.hint}>{travelHint}</Text> : null}

      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          onPress={onToggleEdit}
          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
        >
          <Text style={styles.editBtnText}>{editing ? '미리보기' : '수정'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onConfirm}
          style={({ pressed }) => [styles.confirmBtnGrow, pressed && styles.pressed]}
        >
          <Text style={styles.confirmText}>확정</Text>
        </Pressable>
      </View>
    </SoftCard>
  );
}

function Field({
  label,
  value,
  onChangeText,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={styles.fieldInput}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
    color: colors.accentBlue,
    fontSize: 16,
    fontWeight: '800',
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  thread: {
    flexGrow: 1,
    gap: 14,
    paddingBottom: 8,
  },
  botBubble: {
    alignSelf: 'flex-start',
    gap: 10,
    maxWidth: '88%',
    paddingHorizontal: 16,
    paddingVertical: 14,
    width: '88%',
  },
  bubbleText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  cardEyebrow: {
    color: colors.accentBlue,
    fontSize: 12,
    fontWeight: '800',
  },
  summaryBlock: { gap: 4 },
  editBlock: { gap: 10 },
  field: { gap: 6 },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldInput: {
    backgroundColor: colors.background,
    borderRadius: 14,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  themeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themeChip: {
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  themeChipActive: {
    backgroundColor: colors.chipActive,
  },
  themeChipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  themeChipTextActive: {
    color: colors.card,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  editBtn: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 10,
  },
  editBtnText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    paddingVertical: 10,
  },
  confirmBtnGrow: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    flex: 1,
    paddingVertical: 10,
  },
  confirmText: {
    color: colors.card,
    fontSize: 14,
    fontWeight: '700',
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
  pressed: { opacity: 0.85 },
});
