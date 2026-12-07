# LevelUp 개인화 비서(LLM Agent) 설계 명세서

**작성일:** 2026-12-07  
**상태:** Phase 1 백엔드 에이전트 코어 설계 확정  
**계약 버전:** `assistant-chat/v1`  
**관련 문서:**
- 인계 패키지: [`2026-12-07-assistant-llm-handoff/README.md`](./2026-12-07-assistant-llm-handoff/README.md)
- 팀 공유·연동 가이드: [`2026-12-07-assistant-llm-handoff/04-team-integration-guide.md`](./2026-12-07-assistant-llm-handoff/04-team-integration-guide.md)
- 제품 배경 스펙: [`2026-12-06-levelup-planner-design.md`](./2026-12-06-levelup-planner-design.md) §7 Assistant

---

## 1. 비전 및 적용 범위 (Vision & Scope)

LevelUp 개인화 비서는 단순 명령 파서(intent-to-template)를 넘어, 사용자의 **일정 정본(`Schedule`)·회고(`Review`)·장기 메모리(`AssistantMemory`)**를 바탕으로 **일상 케어(Daily Care)**와 **목표 코칭(Goal Coaching)**을 제공하는 경량 백엔드 LLM 에이전트다.

### 1.1 일상 케어 (Daily Care)
1. **아침 요약 + 준비·이동 리마인더**
   - 당일 및 직전 예정 일정(예: 강남 미팅, 내일 발표, 출국 일정)을 요약하고 일정 성격에 맞는 사전 준비 사항을 선제적으로 리마인드한다.
   - 검증되지 않은 교통 소요 시간이나 사실(예: "강남까지 35분 걸려요")은 절대 임의로 생성하지 않고, "이동 시간은 지도 앱 확인 후 여유 있게 잡아두세요"처럼 정직하게 안내한다.
2. **길이 인식 빈 시간 추천 (`duration`-aware free slot recommendation)**
   - 15~30분 미만 조각 시간에는 무리한 장기 작업을 넣지 않고 가벼운 태스크(메모 정리, 단어 복습) 또는 짧은 휴식을 제안한다.
   - 60분 이상 연속 블록에는 집중 작업, 운동, 학습 등 에너지가 필요한 일정을 배치한다.
3. **선호·습관 적응 (Preference & Habit Adaptation)**
   - 저장된 선호(`preferredFocusWindows`, `needsBufferBetweenEvents`, `weekendRestPreferred`, `notes`)와 최근 회고 패턴을 근거로 시간대·밀도를 맞춘다.
   - 최근 거절 이력(`recentDismissals`)에 기록된 루틴은 반복 추천하지 않는다.
4. **미완료·취소 일정 재조정 지원**
   - `missed` 또는 `skipped` 상태의 일정이 발생하면 자책 없이 공감적으로 안내하고, 열린 슬롯으로 재배치하는 `proposal` 또는 대안 슬롯을 제안한다.
5. **과밀 일정 휴식 케어 (Overpack Rest Care)**
   - 연속 일정이 과도하게 몰려 있거나 버퍼가 없는 날에는 새 일정을 추가하는 대신 휴식·회복 블록이나 다음 날 배치를 우선 권장한다.

### 1.2 목표 코칭 (Goal Coaching)
1. **모호한 목표 구체화 (Clarifying Vague Goals)**
   - "영어 잘하고 싶어", "AI 공부 시작하고 싶어"처럼 추상적인 요청을 받으면 기대 결과(`targetOutcome`), 주간 가용 시간, 마감 시점을 질문하며 부담 없는 첫 행동으로 좁힌다.
2. **현실성 시뮬레이션 (Feasibility Simulation)**
   - `evaluate_goal_pace`를 통해 목표 마감일(`deadlineISO`), 주간 목표 시간(`weeklyTargetMinutes`), 현재 캘린더 여력과 최근 이행률을 대조해 실현 가능성을 수치 근거로 진단한다.
3. **마이크로 액션 분해 (Micro-Action Breakdown)**
   - 큰 목표를 주간 마일스톤(`milestones`)과 오늘 당장 실행 가능한 15~45분 단위 블록으로 쪼개어 제안한다.
4. **페이스 점검 및 계획 조정 (Pace Check & Adjustment)**
   - 최근 2주간 회고 이행률과 누적 실행 시간을 바탕으로 "지금 잘하고 있는지" 객관적 피드백을 제공하고, 일정이 밀렸을 때는 목표 범위 완화 또는 재분배안을 제시한다.

---

## 2. 아키텍처 (Architecture)

무거운 외부 오케스트레이션 프레임워크(LangGraph 등) 대신, `apps/api` 내부에 **직접 제어 가능한 경량 Orchestrator + 듀얼 공식 SDK 어댑터** 구조로 구현한다.

```mermaid
flowchart TB
  Client["Mobile / curl / Playground"] -->|"Authorization: Bearer JWT"| Route["POST /v1/assistant/chat\nGET/DELETE /v1/assistant/memory"]
  Route -->|"API Key 미설정"| Stub["501 assistant_llm_not_configured"]
  Route -->|"API Key 설정됨"| Orch["Custom Orchestrator\napps/api/src/assistant/orchestrator.ts"]

  subgraph Adapters["Dual Official SDK Adapters"]
    OAI["OpenAI Adapter\nopenai SDK · Responses API\ngpt-6.1-terra (reasoning.effort: 'low')"]
    ANT["Anthropic Adapter\n@anthropic-ai/sdk · Messages API\nclaude-sonnet-5-5 (output_config.effort: 'low')"]
  end

  Orch <-->|"LLMAdapter.runAgentLoop\n(maxSteps, AbortSignal)"| Adapters
  Orch -->|"Promise.all 병렬 실행"| Tools["8 Tools\n조회 · 분석 · 제안 · 메모리"]

  Tools -->|"읽기/충돌검사"| Snapshot["Context Snapshot\n(schedules, reviews, dayISO, timezone)"]
  Tools <-->|"읽기/쓰기"| MemStore["AssistantMemoryStore\n(Prisma User.assistantMemoryJson\n또는 InMemoryAssistantMemoryStore)"]
  Tools -->|"상태 기록"| TurnState["AssistantTurnState\n(latestProposal, conflictWarning, latestNavigate)"]
```

### 2.1 핵심 모듈 구성
- **Orchestrator (`apps/api/src/assistant/orchestrator.ts`)**:
  - `RunAgentLoopInput`을 구성하고 `LLMAdapter.runAgentLoop()`를 실행한다.
  - `maxSteps` 상한 내에서 tool call을 반복 처리하며, 한 턴에 반환된 여러 `ToolCallRequest`를 `Promise.all`로 병렬 실행한다.
  - `AssistantTurnState` (`latestProposal`, `latestConflictWarning`, `latestNavigate`)와 실행된 도구 목록(`toolsUsed`), `stepsUsed`, `provider`, `model`을 취합해 `AssistantChatResponse` (`assistant-chat/v1`)를 생성한다.
- **Dual Official SDK Adapters (`apps/api/src/assistant/adapters/`)**:
  - 공통 인터페이스 `LLMAdapter` (`apps/api/src/assistant/adapters/types.ts`)를 구현해 환경 변수(`ASSISTANT_LLM_PROVIDER`)만으로 즉시 전환 가능하다.
  - **OpenAI 어댑터 (`openai`)**: 공식 `openai` SDK의 **Responses API**를 호출하며, 기본 모델 `gpt-6.1-terra` 및 `reasoning: { effort: 'low' }` 설정을 사용한다.
  - **Anthropic 어댑터 (`anthropic`)**: 공식 `@anthropic-ai/sdk`의 **Messages API**를 호출하며, 기본 모델 `claude-sonnet-5-5` 및 `output_config: { effort: 'low' }` 설정을 사용한다.
  - 두 어댑터 모두 `ASSISTANT_REASONING_EFFORT` (`none | low | medium | high`, 기본 `'low'`) 및 `ASSISTANT_LLM_MODEL` 오버라이드를 지원한다.

### 2.2 8개 허용 도구 (Tools)

모든 도구는 `AssistantToolContext`를 통해 작동하며 **Schedule 정본을 직접 수정·저장·삭제하는 write tool은 존재하지 않는다.**

| # | Tool 이름 | 분류 | 역할 및 동작 | 정본 Schedule 수정? |
|---|---|---|---|---|
| 1 | `get_schedule_overview` | 조회 | 특정 날짜/주간/기간의 일정 목록, 상태(`completed`, `missed`, `skipped`, `pending`), 밀도(과밀 여부) 요약 | No |
| 2 | `find_free_slots` | 조회 | 요청 길이(`durationMinutes`), 선호 시간대, `needsBufferBetweenEvents` 버퍼를 반영해 빈 슬롯 탐색 | No |
| 3 | `get_theme_balance` | 조회 | 주간(`week`) 또는 월간(`month`) 5대 라이프 테마(`body`, `mind`, `spirit`, `bond`, `life`) 시간(분) 및 비중 분석 | No |
| 4 | `get_user_habits_and_reviews` | 조회 | 최근 `AssistantDailyReview`(이행률, 정시율, 메모)와 저장된 `AssistantMemory`(선호·습관·거절 이력) 결합 조회 | No |
| 5 | `evaluate_goal_pace` | 분석 | 목표 마감일(`deadlineISO`), 주간 목표 시간(`weeklyTargetMinutes`), 최근 일정·회고 이력을 대조해 페이스/실현성 시뮬레이션 | No |
| 6 | `propose_add_event` | 제안 | `AssistantProposal` 생성 + 기존 일정과의 충돌 검사(`conflictWarning`) 수행 후 `turnState`에 기록 | **No** (확인 버튼용) |
| 7 | `hint_plan_session` | 제안 | `AssistantNavigate` (`'/plan/week'` \| `'/plan/month'`) 라우트 힌트를 `turnState`에 기록 | No |
| 8 | `manage_assistant_memory` | 메모리 | `AssistantMemoryStore`를 통해 선호(`preferences`), 목표(`goals`), 거절 이력(`recentDismissals`)을 조회·저장·수정·초기화 | No (별도 메모리 전용) |

---

## 3. 메모리 모델 및 투명성 (Memory Model)

### 3.1 스키마 및 저장소
`apps/api/prisma/schema.prisma`의 `User` 모델에 다음 두 컬럼이 추가되었다(마이그레이션: `20261207110000_add_assistant_memory`):

- `assistantMemoryJson` (`Json?`)
- `assistantMemoryUpdatedAt` (`DateTime?`)

저장되는 JSON 구조(`AssistantMemory`, `apps/api/src/assistant/types.ts`):

```ts
export type AssistantMemory = {
  preferences: {
    preferredFocusWindows: string[];   // 예: ["20:00-22:00", "09:00-11:00"]
    needsBufferBetweenEvents: boolean; // 일정 간 여백 선호 여부
    weekendRestPreferred: boolean;     // 주말 휴식 우선 여부
    notes: string[];                   // 자유 메모 ("화/목 저녁 집중 높음" 등)
  };
  goals: AssistantGoal[];              // targetOutcome, deadlineISO, weeklyTargetMinutes, milestones
  recentDismissals: string[];          // 사용자가 거절/비선호 표시한 추천 이력
};
```

### 3.2 DB 없는 로컬/샌드박스 폴백 (`InMemoryAssistantMemoryStore`)
- `AssistantMemoryStore` 인터페이스(`get`, `save`, `clear`)를 통해 저장소를 추상화한다.
- Postgres(`DATABASE_URL`)가 연결되지 않은 로컬 개발·단위 테스트·플레이그라운드·골든셋 평가 환경에서는 `InMemoryAssistantMemoryStore`가 자동 폴백으로 동작해 DB 없이도 전체 에이전트 루프를 검증할 수 있다.

### 3.3 사용자 제어 및 투명성 (Transparent View / Edit / Delete)
사용자는 언제든 자신의 개인화 메모리를 확인하고 수정하거나 초기화할 수 있다:
1. **대화형 제어**: 채팅에서 "나에 대해 뭘 기억해?"(`get`), "화요일 밤 선호 저장해줘"(`save`), "개인화 메모리 전부 지워줘"(`clear`) 요청 시 `manage_assistant_memory` 도구로 즉시 반영·보고한다.
2. **REST 엔드포인트**:
   - `GET /v1/assistant/memory` — JWT 인증 사용자의 현재 `memory` 및 `updatedAt` 반환
   - `DELETE /v1/assistant/memory` — JWT 인증 사용자의 `assistantMemoryJson` 초기화

---

## 4. 비협상 경계 및 안전 원칙 (Non-Negotiable Boundaries)

1. **모바일 앱 무수정 (No `apps/mobile` edits in this phase)**
   - 이번 단계에서는 `apps/mobile` UI, `ScheduleContext`, XP/스트릭/퀘스트 도메인 코드를 일절 수정하지 않는다.
   - 백엔드는 `assistant-chat/v1` 계약 슬롯(`POST /v1/assistant/chat`)만 구현하며, 모바일 연결은 별도 얇은 PR로 진행한다.
2. **Schedule 정본 원칙 (Canonical Source of Truth)**
   - XP, 회고, 테마 시간, 퀘스트 판정, 알림은 모두 클라이언트의 `Schedule` 정본에 종속된다.
   - 비서는 일정을 직접 생성·수정·삭제하지 않는다.
3. **확인 게이트 (Proposal Confirmation Gate)**
   - 일정 추가는 반드시 `proposal` 객체로만 내려가며, 충돌 여부(`meta.conflictWarning`)를 함께 노출한다.
   - 사용자가 UI에서 확인 버튼을 누르기 전까지 일정은 저장되지 않는다. 비서 응답에서도 "저장 완료"라고 거짓 표현하지 않는다.
4. **환각 금지 (Zero Hallucination)**
   - 도구 결과(`schedules`, `reviews`, `memory`)에 없는 일정이나 수치를 단정하지 않는다.
   - 장소 이동 시간, 교통 상황, 외부 항공/시설 정보 등 도구가 검증하지 않은 수치를 만들어내지 않는다.
5. **안전한 미설정 폴백 (`501 assistant_llm_not_configured`)**
   - 선택된 프로바이더의 API 키(`OPENAI_API_KEY` 또는 `ANTHROPIC_API_KEY`)가 없으면 라우트는 즉시 `501 { "error": "assistant_llm_not_configured" }`를 반환한다.
   - 클라이언트는 이를 정상 폴백 신호로 해석해 기존 로컬 규칙 비서(`assistantIntent` + `assistantReply`)로 끊김 없이 동작한다.
6. **범위 외 요청 거절 (Out-of-Scope Refusals)**
   - 전체 일정 일괄 삭제, 타인(팀장/친구)에게 외부 메시지 발송, 퀘스트 정산·포인트 수동 판정 요청은 수행하지 않고 이유를 명확히 설명한 뒤 거절한다.

---

## 5. 품질 검증 체계

- **유닛·통합 테스트 (`npm test`)**: 인증(401), 미설정 폴백(501), 8개 도구 동작, 메모리 저장/조회/초기화, 어댑터 모킹 테스트.
- **플레이그라운드 (`npm run assistant:playground`)**: 실제/모의 일정 스냅샷으로 멀티턴 대화를 직접 실행해 응답 톤·도구 호출·`proposal` 출력 점검.
- **한국어 골든셋 평가 (`npm run assistant:eval`)**: `apps/api/src/assistant/eval/goldenCases.ts`에 정의된 36개 현실 한국어 시나리오(아침 브리핑, 30분 조각 슬롯, 과밀 케어, 충돌 경고, 모호 목표 구체화, 페이스 시뮬레이션, 메모리 관리, 안전 거절)를 대상으로 도구 선택·제안 정확도·환각 방지를 검증한다.
