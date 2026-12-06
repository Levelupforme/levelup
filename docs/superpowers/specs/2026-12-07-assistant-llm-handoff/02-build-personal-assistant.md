# 2. 개인화 비서를 만들기 위해 전담자가 할 일

**목표:** “추천해주는 개인 비서” LLM 스택을 **독립적으로** 만들고,  
계약(`03-integration-contract.md`)에 맞는 **chat API**로 노출한다.

앱 전체·퀘스트·XP를 리라이트하지 않는다.

---

## 2.1 미션

1. 사용자 말을 이해한다 (일정 조회·요약·코칭·제안).  
2. **허용 tool만** 호출해 근거를 모은다.  
3. 자연어 `text` + 선택적 `proposal` / `navigate`를 반환한다.  
4. **일정을 직접 저장하지 않는다.**  
5. LLM 장애 시 클라이언트가 규칙으로 갈 수 있게 실패를 명확히 한다.

---

## 2.2 산출물 (Definition of Done)

| 산출물 | 설명 |
|---|---|
| `POST /v1/assistant/chat` | JWT 보호, 아래 스키마 준수 |
| Tool 구현 | 조회·제안용. write tool 없음 |
| 프롬프트 | 시스템 + 도구 사용 규칙 + 한국어 톤 |
| 폴백 신호 | 미설정 시 `501` 또는 `source: "rules"` 서버 폴백 (팀과 택1) |
| 골든셋 | 한국어 대화 30+ 케이스 + 자동/반자동 평가 |
| README 절 | 키 설정, 비용 한도, 로컬 실행법 (실키 커밋 금지) |

---

## 2.3 권장 Tool 목록 (초안 — 팀과 freeze)

| Tool | 하는 일 | 저장? |
|---|---|---|
| `get_today_schedule` | 당일 일정 목록 | No |
| `get_week_summary` | 주간 건수/요약 | No |
| `get_theme_balance` | 주/월 테마 분 | No |
| `suggest_evening_slots` | 오늘 18–21 빈 1h | No |
| `propose_add_event` | proposal JSON만 생성 + 충돌 여부 | **No** |
| `get_review_summary` | 최근 회고 | No |
| `hint_plan_session` | `navigate`: `/plan/week` \| `/plan/month` | No |

구현 시 **기존** `domain/assistantReply`, `themeTime`, `scheduleConflict`, `findEveningSlots` 등을 감싸도 된다. 로직을 복제하지 말 것.

---

## 2.4 구현 단계

### Step A — 계약 확정 (코드 최소)
- [ ] `03-integration-contract.md` request/response 필드 합의  
- [ ] Tool JSON Schema(Zod) 초안 PR  
- [ ] 금지 목록 확인 (대량 삭제, 외부 메시지, 퀘스트 정산 결정)

### Step B — Orchestrator 골격
- [ ] `apps/api/src/routes/assistant.ts` 등록 (`app.ts`)  
- [ ] 키 없으면 `501 { "error": "assistant_llm_not_configured" }`  
- [ ] 통합 테스트: 401 without token, 501 without key  

### Step C — LLM + tools
- [ ] Provider adapter 1개 (OpenAI 호환 권장)  
- [ ] Tool-calling 루프 (max 3–5 step)  
- [ ] `propose_add_event`는 충돌 검사 결과를 proposal/meta에 포함  
- [ ] 응답 `source: "llm"`  

### Step D — 개인화 비서 품질
- [ ] 주간 코칭: tool 근거만 인용 (“이번 주 머리가 62%…”)  
- [ ] 환각 방지: tool에 없는 일정 단정 금지  
- [ ] (선택) 사용자 선호 필드 — 팀 개인화 정책 문서와 맞출 것  
- [ ] 골든셋·latency·token·fallback rate  

### Step E — 연동 준비
- [ ] 계약 버전 bump + 예시 curl  
- [ ] 모바일 팀에 “폴백 클라이언트” 머지 요청 (또는 본인이 얇은 PR)  
→ 상세는 `03-integration-contract.md`

---

## 2.5 기술 선택 가이드

| 항목 | 권장 |
|---|---|
| LangGraph 등 무거운 에이전트 프레임워크 | **초기 비권장** — 핸들러 + provider tools로 시작 |
| SDK | 한 provider adapter로 교체 가능하게 |
| 별도 마이크로서비스 | 트래픽 커지기 전엔 API 프로세스 내 호출로 충분 |
| 모델 | 저렴 모델로 tool 라우팅, 필요 시만 큰 모델 문장 |

---

## 2.6 하지 말 것

- Schedule/Progress JSON을 LLM이 직접 PUT  
- 확인 없는 Google export/import tool  
- 풀 Agent(자동 주간 재배치, 친구에게 연락)  
- 키·대화 원문을 git/README에 커밋  

---

## 2.7 예상 일정 (1인 전담, 러프)

| 주 | 초점 |
|---|---|
| 1 | 계약·501 스텁·tool 스키마·골든셋 초안 |
| 2 | LLM 루프 + 핵심 tools + curl 데모 |
| 3 | 개인화 코칭 문장·평가·비용 가드 |
| 4 | 모바일 연결·폴백 E2E·관측 |

팀 일정에 맞게 줄이되, **Step B 스텁을 먼저** 열면 앱 팀은 폴백 클라이언트만 준비하면 된다.

---

## 2.8 인수 체크 (첫 3일)

1. 앱에서 규칙 Assistant로 “오늘 일정 / 빈 시간 / 운동 넣어줘” 체험  
2. `01-system-architecture.md` + 이 문서 + `03` 정독  
3. `assistantIntent.ts` / `assistantReply.ts` 읽기  
4. 로컬 API `npm test` 통과 확인  
5. Step A PR(스키마만) 오픈  
