# 1. LevelUp 현재 시스템 설계

**대상:** LLM 전담자가 “어디에 붙일지” 이해하기 위한 지도  
**기준:** `main` ~ Phase 20 (Expo 모바일 + Hono API)

---

## 1.1 제품 한 줄

캘린더 일정을 세우고 이행·회고하며, XP/캐릭터를 키우고, 포인트 스테이크 퀘스트로 함께 도전하는 **모바일 플래너**.  
AI는 주력이 아니라 **가벼운 비서 층**(조회·요약·제안)으로 설계됨.

---

## 1.2 전체 구성

```mermaid
flowchart LR
  subgraph Mobile["apps/mobile — Expo"]
    Tabs["탭: Home / Calendar / Assistant / Stats / +"]
    Ctx["Context: Schedule · Progress · Review · Quest · Friend"]
    Dom["domain/* 순수 함수"]
    Loc["AsyncStorage"]
    Nat["로컬 알림 · GPS 샘플 · 위젯 스냅샷"]
  end

  subgraph API["apps/api — Hono"]
    Auth["POST /v1/auth/device → JWT"]
    Sync["GET/PUT /v1/{schedules,progress,reviews,quests,friends}"]
    Cal["Google Calendar import/export"]
    Push["/v1/push/register · notify"]
    Gps["POST /v1/gps/dwell"]
  end

  DB[(Postgres — User 행 + JSON 문서)]

  Tabs --> Ctx --> Dom
  Ctx --> Loc
  Ctx --> Nat
  Loc <-->|HTTPS + Bearer| Sync
  Auth --> Sync
  Sync --> DB
  Cal --> DB
  Push --> Nat
  Gps --> DB
```

**원칙:** **Schedule이 정본**. 회고·XP·테마 통계·퀘스트 hit·알림은 일정에 종속.

---

## 1.3 모바일 레이어

```mermaid
flowchart TB
  UI["app/ 화면 Soft UI"]
  Ctx["state/*Context"]
  Dom["src/domain"]
  Store["src/storage"]
  Api["src/api"]

  UI --> Ctx
  Ctx --> Dom
  Ctx --> Store
  Ctx --> Api
```

| 경로 | 역할 |
|---|---|
| `app/(tabs)/assistant.tsx` | 채팅 UI, proposal 확인 버튼 |
| `src/domain/assistantIntent.ts` | 규칙 의도 파싱 (지금 Assistant 두뇌) |
| `src/domain/assistantReply.ts` | 규칙 답변·proposal·navigate |
| `src/domain/schedule.ts` / `scheduleConflict.ts` | 일정 생성·충돌 검사 |
| `src/domain/themeTime.ts` / `lifeTheme.ts` | 테마 분류·주월 집계 |
| `src/state/ScheduleContext.tsx` | 저장·sync 디바운스 |
| `src/api/sync.ts` | LWW 문서 동기화 |

---

## 1.4 API 표면 (Assistant 제외 — 아직 없음)

| 영역 | 엔드포인트 예 |
|---|---|
| 인증 | `POST /v1/auth/device` |
| Sync | `GET/PUT /v1/schedules`, `progress`, `reviews`, `quests`, `friends` |
| 캘린더 | `.../calendar/google/start|callback|import|export` |
| GPS | `POST /v1/gps/dwell` |
| 푸시 | `POST /v1/push/register`, `POST /v1/push/notify` |
| 친구 | `GET /v1/public/:code` 등 |

**없는 것:** `POST /v1/assistant/chat` ← 전담자가 채울 슬롯.

---

## 1.5 데이터 의존

```mermaid
flowchart LR
  S[Schedule] --> XP[XP / 스트릭 / 컨디션]
  S --> R[회고 / 주간점검 / 일기]
  S --> T[테마 시간]
  S --> Q[퀘스트 회차]
  S --> N[리마인더 / 위젯]
```

Postgres는 MVP에서 User당 **JSON 블롭** sync가 중심이다. 정규화 테이블은 후속 여지.

---

## 1.6 Assistant — 지금 동작 (규칙만)

```mermaid
sequenceDiagram
  participant U as 사용자
  participant UI as assistant.tsx
  participant I as assistantIntent
  participant R as assistantReply
  participant S as ScheduleContext

  U->>UI: 메시지
  UI->>I: parseAssistantIntent
  I->>R: buildAssistantReply + context
  R-->>UI: text, proposal?, navigate?
  U->>UI: 확인 (proposal 있을 때)
  UI->>S: add(...)
```

- LLM 호출 **없음**  
- 빈 시간·테마·계획 세션 이동·일정 제안은 **전부 규칙**  
- 충돌 시 문구만 넣고, 저장은 확인 후

---

## 1.7 AI가 들어갈 자리 (설계상)

```mermaid
flowchart TB
  subgraph Sense["인식·대화 — 향후 LLM"]
    Orch[Orchestrator]
  end
  subgraph Decide["판정 — 기존 도메인 Non-AI"]
    Tools[충돌·테마·슬롯·조회]
  end
  subgraph Act["실행 — 사용자 승인"]
    Write[Schedule / Review 저장]
  end
  Orch -->|tool 호출| Tools
  Tools -->|proposal| Act
```

LLM은 **Sense**만. Decide/Act는 기존 코드가 소유.

---

## 1.8 코드 진입점 치트시트

```text
apps/mobile/
  app/(tabs)/assistant.tsx          # UI
  src/domain/assistantIntent.ts
  src/domain/assistantReply.ts
  src/domain/scheduleConflict.ts
  src/api/client.ts                 # apiFetch + JWT
apps/api/
  src/app.ts                        # 라우트 등록
  src/routes/sync.ts
  (예정) src/routes/assistant.ts
  (예정) src/assistant/orchestrator.ts
```

레포 루트 README의 테스트:

```bash
cd apps/mobile && npm test
cd apps/api && npm test
```
