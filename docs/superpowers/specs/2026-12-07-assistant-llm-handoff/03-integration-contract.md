# 3. 기존 시스템과 연결하는 방법 (Integration Contract)

**계약 버전:** `assistant-chat/v1`  
**한 줄:** LLM 전담이 `POST /v1/assistant/chat`만 채우면, 앱은 그 포인트를 호출하고 실패 시 **기존 규칙 Assistant**로 간다.

---

## 3.1 연결 다이어그램

```mermaid
flowchart TB
  subgraph Existing["이미 있는 LevelUp"]
    UI["assistant.tsx"]
    Rules["assistantIntent + assistantReply"]
    Add["ScheduleContext.add / navigate"]
  end

  subgraph Slot["연결 슬롯 — 전담 구현"]
    EP["POST /v1/assistant/chat"]
    LLM["LLM Orchestrator + tools"]
  end

  UI -->|"1. chat()"| EP
  EP --> LLM
  LLM -->|"2. 동일 스키마 JSON"| UI
  UI -->|"실패/501/타임아웃"| Rules
  Rules --> UI
  UI -->|"3. 사용자 확인"| Add
```

**포인트만 연결:** 예. UI·Schedule·규칙 폴백은 유지하고, `EP` 구현체만 교체/활성화.

---

## 3.2 API 계약 — `POST /v1/assistant/chat`

### 인증
- 헤더: `Authorization: Bearer <device JWT>` (기존 `apiFetch`와 동일)  
- 없으면 `401 { "error": "unauthorized" }`

### Request (`assistant-chat/v1`)

```json
{
  "message": "이번 주 테마 어때?",
  "messages": [
    { "role": "user", "content": "안녕" },
    { "role": "assistant", "content": "무엇을 도울까요?" },
    { "role": "user", "content": "이번 주 테마 어때?" }
  ],
  "context": {
    "dayISO": "2026-12-07",
    "timezone": "Asia/Seoul",
    "schedules": [],
    "reviews": []
  }
}
```

| 필드 | 필수 | 설명 |
|---|---|---|
| `message` | 권장 | 최신 사용자 발화 (단축) |
| `messages` | 선택 | 멀티턴. 없으면 `message`만 |
| `context.dayISO` | 권장 | 앱 “오늘” |
| `context.schedules` | MVP 허용 | 클라이언트 스냅샷. 이후 서버 sync로 대체 가능 |
| `context.reviews` | MVP 허용 | 동일 |

`context` 대량화는 나중에 서버 조회로 옮겨도 **URL과 응답 필드명은 유지**.

### Response (`assistant-chat/v1`)

```json
{
  "text": "이번 주는 머리 비중이 커요. …",
  "proposal": null,
  "navigate": null,
  "source": "llm",
  "meta": {
    "model": "…",
    "conflictWarning": null
  }
}
```

일정 제안 예:

```json
{
  "text": "19:00에 \"운동\"을 넣을까요?\n주의: \"회의\"와 시간이 겹쳐요.",
  "proposal": {
    "title": "운동",
    "startsAt": "2026-12-07T10:00:00.000Z",
    "endsAt": "2026-12-07T11:00:00.000Z",
    "category": "body",
    "kind": "event"
  },
  "navigate": null,
  "source": "llm",
  "meta": {
    "conflictWarning": "\"회의\"와 시간이 겹쳐요."
  }
}
```

계획 세션 예:

```json
{
  "text": "주간 계획 세션으로 이동할까요?",
  "proposal": null,
  "navigate": "/plan/week",
  "source": "llm"
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `text` | string | 필수. 화면에 표시 |
| `proposal` | object \| null | 있으면 확인 버튼. **저장 아님** |
| `proposal.title` | string | |
| `proposal.startsAt` / `endsAt` | ISO-8601 string | |
| `proposal.category` | `body\|mind\|spirit\|bond\|life` | |
| `proposal.kind` | `event\|task` | |
| `navigate` | `"/plan/week"\|"/plan/month"\|null` | 라우트만 |
| `source` | `"llm"\|"rules"` | 관측용 |
| `meta` | object | 선택 |

### 에러

| HTTP | body | 클라이언트 행동 |
|---|---|---|
| 401 | `unauthorized` | 재인증 / 규칙 폴백 |
| 501 | `assistant_llm_not_configured` | **규칙 폴백** (정상 경로) |
| 503 / 504 | 과부하·타임아웃 | 규칙 폴백 |
| 400 | `invalid_body` | 규칙 폴백 또는 에러 토스트 |
| 502 | provider 실패 | 규칙 폴백 |

**중요:** 501은 “아직 비서 미완”의 **성공적 신호**로 취급한다. 앱이 죽으면 안 된다.

---

## 3.3 모바일 연결 절차 (기존 팀 또는 전담 얇은 PR)

1. `src/api/assistantClient.ts` 추가  
   - `chat(body) → Response`  
   - 501/5xx/network → `{ ok: false, reason }`  
2. `assistant.tsx` `send()`:
   ```text
   const remote = await tryAssistantChat(...)
   if (remote.ok) use remote.text / proposal / navigate
   else use parseAssistantIntent + buildAssistantReply  // 지금과 동일
   ```
3. `confirmProposal`는 **기존 그대로** `ScheduleContext.add`  
4. E2E:  
   - API 501 → 규칙 답변  
   - API 200 proposal → 확인 전 일정 수 동일, 확인 후 +1  

스텁만 먼저 열려 있으면 앱 PR과 LLM PR을 **병렬**로 진행 가능.

---

## 3.4 서버 스텁 (전담 Day 1에 열기 권장)

```text
POST /v1/assistant/chat
  → requireAuth
  → if !LLM_CONFIG: 501 { "error": "assistant_llm_not_configured" }
  → else: orchestrator...
```

`apps/api/src/app.ts`에 `registerAssistantRoutes(api)` 한 줄.

환경 변수 예 (이름만, 실값 금지):

```text
ASSISTANT_LLM_API_KEY=
ASSISTANT_LLM_BASE_URL=
ASSISTANT_LLM_MODEL=
```

---

## 3.5 연동 체크리스트 (출시 직전)

- [ ] curl + JWT로 200 text-only  
- [ ] curl로 proposal 형태 검증 (저장 없이)  
- [ ] 앱에서 501 폴백 UX  
- [ ] 앱에서 LLM proposal 확인 저장  
- [ ] 충돌 있는 proposal 문구 표시  
- [ ] navigate `/plan/week` 동작  
- [ ] 키 제거 후 전체 Assistant 시나리오 = 규칙만으로 통과  
- [ ] 로그에 API 키·불필요 PII 장기 원문 없음  

---

## 3.6 계약 변경 규칙

- 필드 추가: backward compatible이면 `meta` 또는 optional 필드  
- 필드 삭제/의미 변경: `assistant-chat/v2`로 버전 bump, 팀 공유  
- Tool 내부 구현 변경: 계약 버전 불변 (응답 스키마만 지키면 됨)

---

## 3.7 “이것만 연결하면 되나?”에 대한 답

**예.**  
개인화 비서 바이너리/서비스가 이 HTTP 계약을 지키면, LevelUp은:

1. chat URL만 호출하고  
2. 실패하면 규칙으로 돌아가고  
3. 성공해도 저장은 확인 버튼뿐  

추가 연결이 필요해지는 경우(후속): 서버가 sync DB에서 일정을 직접 읽을 때 — 그때도 **같은 POST URL**, request의 `context.schedules`만 비워도 되게 만들면 앱 변경을 최소화할 수 있다.
