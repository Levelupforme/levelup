# LevelUp — LLM Assistant 전담 작업 가이드

> **최신 인계본으로 이동:**  
> [`2026-12-07-assistant-llm-handoff/README.md`](./2026-12-07-assistant-llm-handoff/README.md)  
> (시스템 설계 · 할 일 · 연결 계약 3종)

**날짜:** 2026-12-06  
**대상:** 나중에 “개인 비서형 LLM”만 맡아 붙일 사람  
**전제:** Schedule 정본 · 규칙 Assistant · 확인 후 저장 아키텍처는 **이미 있음**. LLM은 그 위에 얹는다.

관련: 디자인 스펙 §7, Phase 6 플랜(규칙 우선·선택적 LLM).

---

## 0. 한 줄 미션

> 사용자 말을 이해해 **조회·요약·추천 문장**을 만들고,  
> **허용된 tool만** 호출하며,  
> 일정 변경은 **proposal → 사용자 확인 → 기존 Schedule 엔진**으로만 반영한다.

직접 DB write, 승인 없는 대량 재배치, 외부 연락 대행은 **범위 밖**.

---

## 1. 지금 상태 (전담자가 받을 자산)

| 이미 있음 | 아직 없음 |
|---|---|
| `assistantIntent` / `assistantReply` 규칙 엔진 | API Orchestrator |
| Assistant 탭 UI (스레드, proposal 카드, navigate) | LLM 호출·tool-calling 루프 |
| `findConflicts`, 테마 통계, 빈 시간 슬롯, 계획 세션 라우트 | 프롬프트/평가셋/관측 |
| device JWT, sync, push 뼈대 | `OPENAI_API_KEY` 등 실연동·비용 한도 |

전담자는 **앱 전체를 다시 짜지 않는다.**  
규칙 엔진을 대체하는 게 아니라, **규칙 = 폴백·tool 구현체**, LLM = **라우팅·문장**으로 붙인다.

---

## 2. 책임 범위 (RACI식)

### 전담이 소유
- Orchestrator API 설계·구현
- Tool 스키마 정의 (이름, 인자, 반환 JSON)
- 시스템/개발 프롬프트, 안전 정책
- LLM 제공자 연동, 타임아웃·재시도·폴백
- 평가셋(골든 대화), 회귀 테스트
- 토큰/비용/레이트리밋, 로그(개인정보 마스킹)
- Assistant UX에 “생각 중 / 실패 시 규칙으로 전환” 상태

### 전담이 **안** 하는 것 (다른 트랙 / 기존 코드)
- 퀘스트 정산, GPS, XP 공식 변경
- Soft UI 전체 리디자인
- 풀 Agent(자동 재배치·카톡 대행)
- 네이티브 홈 위젯 바이너리

### 반드시 협업
- 모바일: proposal 카드가 서버 proposal 스키마와 맞는지
- 도메인: tool이 호출하는 순수 함수는 기존 `domain/*` 재사용

---

## 3. 해야 할 일 (작업 분해)

### Phase L1 — 계약 고정 (설계, 코드 거의 없음) · ~수일
1. Tool 목록 freeze (초안):
   - `get_today_schedule` / `get_week_summary`
   - `get_theme_balance` (week|month)
   - `suggest_evening_slots`
   - `propose_add_event` → **저장 아님**, proposal JSON만
   - `get_review_summary`
   - (선택) `open_plan_session` → navigate 힌트만
2. 입출력 JSON 스키마 문서화 (Zod로 나중에 검증)
3. 실패 정책: LLM 오류·타임아웃 → **기존 규칙 엔진으로 폴백**, UI 안 죽임
4. 금지 목록: raw SQL, 임의 sync write, 친구에게 메시지 전송 tool 없음

**완료 기준:** 팀이 tool 스펙에 서명(합의)한 1페이지.

### Phase L2 — 서버 Orchestrator · ~1–2주
1. `POST /v1/assistant/chat` (auth: device JWT)
   - body: `{ messages[], clientContext? }`  
   - `clientContext`는 최소화(dayISO 등). **대량 일정은 서버가 sync 문서/tool로 읽기**가 이상적. MVP는 클라이언트가 snapshot을 보내도 됨(합의).
2. LLM 클라이언트 어댑터 (OpenAI 호환 또는 Anthropic — **한 곳만** 먼저)
3. Tool-calling 루프:
   - max steps 예: 3–5
   - 각 tool → 기존 도메인/Prisma 읽기 전용 또는 proposal builder
4. 응답: `{ text, proposal?, navigate?, usedModel, fellBackToRules }`
5. env: `ASSISTANT_LLM_URL` / API key — **없으면 501이 아니라 rules 경로** (또는 클라이언트가 로컬 규칙 유지)

**완료 기준:** curl/테스트로 “오늘 일정”, “빈 시간”, “7시 운동 제안”이 proposal까지 오고 DB는 안 바뀜.

### Phase L3 — 모바일 연결 · ~수일
1. Assistant 탭: 로컬 규칙 직행 → `apiFetch('/v1/assistant/chat')` 우선
2. 실패/무키 → 지금 `parseAssistantIntent` 폴백
3. 기존 proposal 확인 → `ScheduleContext.add` 유지 (충돌 문구는 서버/도메인 결과 표시)
4. 로딩·에러 카피

**완료 기준:** 실기기/웹에서 확인 누르기 전에는 일정 수 불변, 확인 후 1건 증가.

### Phase L4 — 비서 품질 · 개인화 (본격 “추천”) · 진행형
1. 주간 코칭 프롬프트 (테마 분 + 스트릭 + 회고 요약 tool 결과만 근거로)
2. 짧은 메모리: “선호 운동 시간대” 등 **명시 필드**만 (몰래 프로파일링 금지 — 개인화 문서 §3.4와 맞출 것)
3. 골든셋 30–50턴: 한국어 일정 말투, 거절, 모호한 말, 충돌 케이스
4. 회귀: tool 스키마 스냅샷 테스트 + 폴백 테스트
5. 관측: 토큰, latency, fallback rate, proposal 수락률

**완료 기준:** 골든셋 통과율 목표치 + fallback rate 모니터링 대시보드(또는 로그 쿼리) .

### Phase L5 — 하지 말 것 (명시적 아웃)
- LangGraph 다단계 자율 에이전트로 일정 일괄 수정
- 사용자 확인 없는 Calendar export/import
- 퀘스트 스테이크·정산을 LLM이 결정

---

## 4. 하루 일과 / 협업 방식

| 리듬 | 내용 |
|---|---|
| Kickoff | tool 스펙 합의 (L1) — 플래너/도메인 오너 1회 |
| 구현 | API 브랜치 `assistant-llm`, 모바일은 얇은 클라이언트만 |
| PR 규칙 | Orchestrator PR에 **폴백 테스트 필수**, “LLM 없이 CI green” |
| 주간 | 골든셋 실패 케이스 3개 리뷰 + 프롬프트 패치 |
| 보안 | 키는 서버만, 로그에 일정 제목 원문 장기 보관 정책 팀 합의 |

추천 스킬셋: TypeScript, HTTP API, 한 가지 LLM SDK, Zod, “tool use” 디버깅.  
RN UI는 최소 수정만 — Soft UI는 기존 패턴 유지.

---

## 5. 기술 선택 (가이드, 미확정 허용)

| 선택지 | 권장 |
|---|---|
| LangGraph / 에이전트 프레임워크 | **초기엔 비권장.** 핸들러 + provider tool-calling으로 충분 |
| SDK | OpenAI-compatible **하나**로 시작 (교체 가능하게 adapter) |
| 호스팅 | API 프로세스 내부 호출 (별도 에이전트 서비스는 트래픽 커지면) |
| 모델 | 싼 모델로 intent/tool, 필요 시만 큰 모델로 문장 — 비용 가드 |

프레임워크를 쓰더라도 **tool 구현은 우리 `domain/*`를 감싼 함수**여야 함. 그래프 안에 일정 로직을 새로 짜지 말 것.

---

## 6. 인수인계 체크리스트 (첫 주)

- [ ] Assistant 탭에서 규칙 경로 한 바퀴 체험 (오늘/테마/빈 시간/추가 확인)
- [ ] `assistantIntent.ts` / `assistantReply.ts` / `scheduleConflict.ts` 읽기
- [ ] sync가 schedules/reviews를 어떻게 서버에 두는지 확인
- [ ] 이 문서 L1 tool 목록 초안을 PR description으로 올리기
- [ ] `.env.example`에 LLM 키 placeholder만 (실값 금지)

---

## 7. 성공 정의

1. 키 없음 → 오늘과 동일한 규칙 Assistant  
2. 키 있음 → 자연어 추천·설명이 나아지고, **같은 proposal 게이트**  
3. LLM이 이상해도 일정/포인트/퀘스트가 勝手히 안 바뀜  
4. 전담자 한 명이 L2–L3를 독립 머지 가능한 단위로 끝낼 수 있음
