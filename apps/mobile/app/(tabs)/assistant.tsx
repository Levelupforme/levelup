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

import { requestAssistantChat } from '@/src/api/assistantClient';
import { apiFetch } from '@/src/api/client';
import { clearToken } from '@/src/api/deviceAuth';
import { ScreenBackdrop } from '@/src/components/ScreenBackdrop';
import { SoftCard } from '@/src/components/SoftCard';
import { parseAssistantIntent } from '@/src/domain/assistantIntent';
import {
  buildAssistantReply,
  type AssistantNavigate,
  type AssistantProposal,
} from '@/src/domain/assistantReply';
import { useReview } from '@/src/state/ReviewContext';
import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

type ChatMessage = {
  id: string;
  role: 'bot' | 'user';
  text: string;
  proposal?: AssistantProposal;
  navigate?: AssistantNavigate;
  proposalDone?: boolean;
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

export default function AssistantScreen() {
  const { items, add } = useSchedule();
  const { state: reviewState } = useReview();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: '오늘 일정·회고·빈 시간·테마·계획 세션을 물어보세요. 예: "주간 계획", "이번 주 테마", "저녁 7시에 운동 넣어줘". 일정 추가는 확인 후에만 반영해요.',
    },
  ]);
  const scrollRef = useRef<ScrollView>(null);
  const dayISO = localDayISO();

  const ctx = useMemo(
    () => ({ dayISO, items, reviews: reviewState.reviews }),
    [dayISO, items, reviewState.reviews],
  );

  async function assistantFetch(path: string, init?: RequestInit): Promise<Response> {
    const res = await apiFetch(path, init);
    if (res.status !== 401) return res;
    await clearToken();
    return apiFetch(path, init);
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setDraft('');
    const userMsg: ChatMessage = { id: newId(), role: 'user', text };
    const history = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-12)
      .map((m) => ({
        role: (m.role === 'bot' ? 'assistant' : 'user') as 'assistant' | 'user',
        content: m.text,
      }));
    history.push({ role: 'user', content: text });

    setMessages((prev) => [...prev, userMsg]);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
      const remote = await requestAssistantChat(
        {
          message: text,
          messages: history,
          context: {
            dayISO,
            nowISO: new Date().toISOString(),
            timezone,
            schedules: items,
            reviews: reviewState.reviews,
          },
        },
        assistantFetch,
      );

      if (remote.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: 'bot',
            text: remote.text,
            proposal: remote.proposal,
            navigate: remote.navigate,
          },
        ]);
      } else {
        const intent = parseAssistantIntent(text);
        const reply = buildAssistantReply(intent, ctx);
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: 'bot',
            text: reply.text,
            proposal: reply.proposal,
            navigate: reply.navigate,
          },
        ]);
      }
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
            <Text style={styles.title}>Assistant</Text>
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
            {busy ? <Text style={styles.analyzing}>● 생각 중...</Text> : null}
          </ScrollView>

          <View style={styles.composer}>
            <TextInput
              onChangeText={setDraft}
              onSubmitEditing={() => void send()}
              placeholder="메시지 입력"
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
  },
  bubbleText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  confirmBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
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
