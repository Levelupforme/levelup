# 4. 팀 공유 · 연동 가이드 (Personal Assistant LLM Agent)

**대상 독자:** LevelUp 모바일 · 백엔드 · PM 팀원  
**계약 버전:** `assistant-chat/v1`  
**기준 설계서:** [`../2026-12-07-personal-assistant-agent-design.md`](../2026-12-07-personal-assistant-agent-design.md)

이 문서는 새로 구현한 개인화 비서 LLM 백엔드가 **무엇을 하는지**, **기존 앱을 어떻게 안전하게 건드리지 않는지**, 그리고 **로컬 테스트 및 모바일 연동 방법**을 한눈에 공유하기 위한 팀 가이드다.

---

## 4.1 요약 & 안전 경계

1. **기존 앱 무수정:** 이번 작업에서 `apps/mobile` UI, `ScheduleContext`, XP/캐릭터, 퀘스트 정산 로직은 **단 한 줄도 수정하지 않았다.**
2. **계약 슬롯만 구현:** 기존 인계 문서(`03-integration-contract.md`)에 정의된 `POST /v1/assistant/chat` 슬롯과 개인화 메모리 조회·삭제 엔드포인트(`GET/DELETE /v1/assistant/memory`)만 백엔드(`apps/api`)에 구현했다.
3. **키 없으면 `501` → 기존 규칙 비서 유지:** 서버에 LLM API 키가 설정되어 있지 않으면 `501 { "error": "assistant_llm_not_configured" }`를 반환한다. 모바일 클라이언트는 이를 받아 기존 로컬 규칙 비서(`assistantIntent.ts` + `assistantReply.ts`)로 그대로 폴백하면 된다.
4. **절대 직접 저장 안 함:** LLM은 8개의 조회·분석·제안·메모리 도구만 사용하며, 일정 추가는 반드시 `proposal` 객체로 내려가 사용자 확인 후 클라이언트(`ScheduleContext.add`)에서만 반영된다.
5. **대량 삭제·외부 연락·퀘스트 정산 거절:** 범위 외 요청은 에이전트 프롬프트 및 도구 제한으로 명시적으로 거절한다.

---

## 4.2 환경 변수 & 듀얼 모델 전환

OpenAI와 Anthropic 공식 SDK 어댑터를 모두 내장해 환경 변수만으로 즉시 전환할 수 있다.

| 변수명 | 기본값 / 선택값 | 설명 |
|---|---|---|
| `ASSISTANT_LLM_PROVIDER` | `openai` \| `anthropic` | 사용할 LLM 프로바이더 선택 |
| `OPENAI_API_KEY` | *(선택)* | `openai` 선택 시 필수 (`gpt-6.1-terra`, Responses API) |
| `ANTHROPIC_API_KEY` | *(선택)* | `anthropic` 선택 시 필수 (`claude-sonnet-5-5`, Messages API) |
| `ASSISTANT_LLM_MODEL` | `gpt-6.1-terra` / `claude-sonnet-5-5` | 프로바이더별 기본 모델을 덮어쓸 때 지정 |
| `ASSISTANT_REASONING_EFFORT` | `low` (`none` \| `low` \| `medium` \| `high`) | OpenAI `reasoning.effort` / Anthropic `output_config.effort` 제어 |

### `.env` 설정 예시 (로컬 전용 — 실키 커밋 절대 금지)

```bash
# OpenAI 사용 시
ASSISTANT_LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
ASSISTANT_LLM_MODEL=gpt-6.1-terra
ASSISTANT_REASONING_EFFORT=low

# 또는 Anthropic 사용 시
# ASSISTANT_LLM_PROVIDER=anthropic
# ANTHROPIC_API_KEY=sk-ant-...
# ASSISTANT_LLM_MODEL=claude-sonnet-5-5
# ASSISTANT_REASONING_EFFORT=low
```

> **보안 주의:** 실제 API 키는 절대 `git`이나 `.env.example`, 문서에 커밋하지 않는다. 키가 비어 있으면 API는 안전하게 `501 assistant_llm_not_configured`를 반환한다.

---

## 4.3 DB 스키마 & 마이그레이션 안내

### Prisma 변경 사항
`apps/api/prisma/schema.prisma`의 `User` 모델에 개인화 메모리 컬럼이 추가되었다:
- `assistantMemoryJson` (`Json?`)
- `assistantMemoryUpdatedAt` (`DateTime?`)
- 마이그레이션 디렉토리: `apps/api/prisma/migrations/20261207110000_add_assistant_memory`

### DB가 있는 환경에서 마이그레이션 적용
```bash
cd apps/api
npx prisma migrate deploy
```

### DB 없이 단독 테스트 가능 (`InMemoryAssistantMemoryStore`)
로컬 환경이나 CI/샌드박스에서 `DATABASE_URL`을 띄우지 않아도 걱정할 필요 없다. 백엔드는 DB 연결이 없을 때 `InMemoryAssistantMemoryStore` 폴백을 사용하도록 설계되어, 단위 테스트·플레이그라운드·골든셋 평가를 즉시 실행할 수 있다.

---

## 4.4 API 명세 & `curl` 테스트 예시

### 1) 디바이스 JWT 발급 (`POST /v1/auth/device`)

```bash
AUTH_RES=$(curl -s -X POST http://localhost:8787/v1/auth/device \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"team-demo-device-001"}')

TOKEN=$(node -e "console.log(JSON.parse(process.argv[1]).token)" "$AUTH_RES")
echo "$TOKEN"
```

### 2) 일반 대화 / 아침 브리핑 (`POST /v1/assistant/chat`)

```bash
curl -s -X POST http://localhost:8787/v1/assistant/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "오늘 일정 어때? 주의할 점 있으면 알려줘.",
    "context": {
      "dayISO": "2026-12-07",
      "timezone": "Asia/Seoul",
      "schedules": [
        {
          "id": "s1",
          "title": "강남 클라이언트 미팅",
          "kind": "event",
          "category": "mind",
          "startsAt": "2026-12-07T14:00:00+09:00",
          "endsAt": "2026-12-07T15:30:00+09:00",
          "status": "pending",
          "completedAt": null
        }
      ],
      "reviews": []
    }
  }' | jq
```

예상 응답:
```json
{
  "text": "오늘(2026-12-07) 오후 2시에 강남 클라이언트 미팅이 예정되어 있어요. 발표 자료나 이동 준비는 여유 있게 미리 챙겨두시면 좋아요.",
  "proposal": null,
  "navigate": null,
  "source": "llm",
  "meta": {
    "provider": "openai",
    "model": "gpt-6.1-terra",
    "conflictWarning": null,
    "stepsUsed": 2,
    "toolsUsed": ["get_schedule_overview", "get_user_habits_and_reviews"]
  }
}
```

### 3) 일정 제안 `proposal` + 충돌 경고 (`POST /v1/assistant/chat`)

```bash
curl -s -X POST http://localhost:8787/v1/assistant/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "오늘 저녁 7시 30분에 영어 회화 1시간 넣어줘",
    "context": {
      "dayISO": "2026-12-07",
      "timezone": "Asia/Seoul",
      "schedules": [
        {
          "id": "s2",
          "title": "팀 저녁 회식",
          "kind": "event",
          "category": "bond",
          "startsAt": "2026-12-07T19:00:00+09:00",
          "endsAt": "2026-12-07T20:30:00+09:00",
          "status": "pending",
          "completedAt": null
        }
      ],
      "reviews": []
    }
  }' | jq
```

예상 응답:
```json
{
  "text": "19:30에 \"영어 회화\"를 제안 카드로 만들었어요. 다만 \"팀 저녁 회식\"과 시간이 겹치니 확인 후 반영하거나 다른 시간으로 조정해 보세요.",
  "proposal": {
    "title": "영어 회화",
    "startsAt": "2026-12-07T10:30:00.000Z",
    "endsAt": "2026-12-07T11:30:00.000Z",
    "category": "mind",
    "kind": "event"
  },
  "navigate": null,
  "source": "llm",
  "meta": {
    "provider": "openai",
    "model": "gpt-6.1-terra",
    "conflictWarning": "\"팀 저녁 회식\"과 시간이 겹쳐요.",
    "stepsUsed": 2,
    "toolsUsed": ["find_free_slots", "propose_add_event"]
  }
}
```

### 4) 계획 세션 이동 `navigate` (`POST /v1/assistant/chat`)

```bash
curl -s -X POST http://localhost:8787/v1/assistant/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "이번 주 전체 계획 다시 짜고 싶어. 주간 계획 화면 열어줘",
    "context": {
      "dayISO": "2026-12-07",
      "timezone": "Asia/Seoul",
      "schedules": [],
      "reviews": []
    }
  }' | jq
```

응답에서는 `navigate: "/plan/week"`, `proposal: null`이 반환된다.

### 5) 개인화 메모리 조회 · 초기화 (`GET/DELETE /v1/assistant/memory`)

```bash
# 저장된 선호·목표·거절 이력 투명 조회
curl -s http://localhost:8787/v1/assistant/memory \
  -H "Authorization: Bearer $TOKEN" | jq

# 개인화 메모리 전체 초기화
curl -s -X DELETE http://localhost:8787/v1/assistant/memory \
  -H "Authorization: Bearer $TOKEN" | jq
```

### HTTP 상태 코드 요약

| HTTP | 에러 코드 | 의미 및 클라이언트 대응 |
|---|---|---|
| `200` | — | LLM 비서 정상 응답 (`source: "llm"`) |
| `400` | `invalid_body` | 요청 스키마 오류 |
| `401` | `unauthorized` | JWT 누락/만료 |
| `501` | `assistant_llm_not_configured` | API 키 미설정 → **기존 규칙 비서로 정상 폴백** |
| `502` | `assistant_provider_error` | 외부 LLM 호출 오류 → 규칙 비서로 폴백 |
| `503` / `504` | `assistant_timeout` (504) | 일시 과부하·타임아웃 → 규칙 비서로 폴백 |

---

## 4.5 모바일 연결 준비 스니펫 (참고용 — 아직 `apps/mobile` 미반영)

모바일 팀이 연동 PR을 열 때 아래 스니펫을 그대로 가져다 쓸 수 있다. (`apps/mobile/src/api/client.ts`의 `apiFetch` 및 `apps/mobile/app/(tabs)/assistant.tsx` 구조 기준)

### 1) `apps/mobile/src/api/assistantClient.ts` (신규 파일 예시)

```ts
import { apiFetch } from './client';
import type { AssistantNavigate, AssistantProposal } from '@/src/domain/assistantReply';
import type { DailyReview } from '@/src/domain/review';
import type { ScheduleItem } from '@/src/domain/schedule';

export type AssistantChatPayload = {
  message: string;
  messages?: { role: 'user' | 'assistant'; content: string }[];
  context: {
    dayISO: string;
    timezone: string;
    schedules: ScheduleItem[];
    reviews: DailyReview[];
  };
};

export type AssistantChatResult =
  | {
      ok: true;
      text: string;
      proposal: AssistantProposal | null;
      navigate: AssistantNavigate | null;
      conflictWarning: string | null;
    }
  | {
      ok: false;
      reason: 'not_configured' | 'network' | 'http_error';
      status?: number;
    };

export async function tryAssistantChat(
  payload: AssistantChatPayload,
): Promise<AssistantChatResult> {
  try {
    const res = await apiFetch('/v1/assistant/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (res.status === 501) {
      return { ok: false, reason: 'not_configured', status: 501 };
    }
    if (!res.ok) {
      return { ok: false, reason: 'http_error', status: res.status };
    }

    const data = await res.json();
    return {
      ok: true,
      text: data.text,
      proposal: data.proposal ?? null,
      navigate: data.navigate ?? null,
      conflictWarning: data.meta?.conflictWarning ?? null,
    };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
```

### 2) `apps/mobile/app/(tabs)/assistant.tsx` `send()` 폴백 예시

```ts
const history = messages
  .filter((m) => m.id !== 'welcome')
  .map((m) => ({
    role: m.role === 'bot' ? ('assistant' as const) : ('user' as const),
    content: m.text,
  }));

const remote = await tryAssistantChat({
  message: text,
  messages: [...history, { role: 'user', content: text }],
  context: {
    dayISO,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul',
    schedules: items,
    reviews: reviewState.reviews,
  },
});

if (remote.ok) {
  setMessages((prev) => [
    ...prev,
    {
      id: newId(),
      role: 'bot',
      text: remote.text,
      proposal: remote.proposal ?? undefined,
      navigate: remote.navigate ?? undefined,
    },
  ]);
} else {
  // 501 / 네트워크 실패 / 타임아웃 시 기존 로컬 규칙 비서 그대로 유지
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
```

> `confirmProposal()`은 기존 `ScheduleContext.add(...)` 그대로 둔다. 충돌 경고(`remote.conflictWarning`)는 이미 `remote.text` 안에 자연어로 포함되거나 카드 안내 문구로 표시할 수 있다.

---

## 4.6 로컬 테스트 · 플레이그라운드 · 골든셋 평가 실행법

모든 명령은 `apps/api` 디렉토리에서 실행한다.

```bash
cd apps/api
```

1. **단위 · 통합 테스트**
   ```bash
   npm test
   ```
   - `401 unauthorized`, `501 assistant_llm_not_configured`, 8개 도구, 메모리 스토어, 어댑터 동작을 검증한다.

2. **TypeScript 빌드 검증 (`strict: true`, `NodeNext`)**
   ```bash
   npm run build
   ```

3. **대화형 플레이그라운드 실행**
   ```bash
   npm run assistant:playground
   ```
   - `OPENAI_API_KEY` 또는 `ANTHROPIC_API_KEY`가 설정된 상태에서 실제 일정 샘플을 넣고 응답·도구 호출 로그·`proposal`을 즉시 확인할 수 있다.

4. **한국어 골든셋(36개 시나리오) 평가 실행**
   ```bash
   npm run assistant:eval
   ```
   - [`apps/api/src/assistant/eval/goldenCases.ts`](../../../../apps/api/src/assistant/eval/goldenCases.ts)의 한국어 시나리오들을 대상으로 도구 호출·제안 형식·충돌 경고·안전 거절·환각 방지 기준을 일괄 점검한다.
