# LevelUp — 개인화 비서(LLM) 전담 인계 패키지

**날짜:** 2026-12-07  
**독자:** 개인화 LLM 비서를 **전담**으로 만들고, 기존 LevelUp에 **연결**할 사람  
**팀 결정:** 플래너·규칙 엔진을 먼저 유지하고, LLM은 나중에 `POST /v1/assistant/chat`에 붙인다. LLM이 없거나 실패하면 **지금처럼 규칙 Assistant**로 동작한다.

---

## 읽기 순서 (필수)

| # | 문서 | 내용 |
|---|---|---|
| 1 | [`01-system-architecture.md`](./01-system-architecture.md) | **지금** 시스템이 어떻게 생겼는지 |
| 2 | [`02-build-personal-assistant.md`](./02-build-personal-assistant.md) | 전담자가 **무엇을 만들어야** 하는지 |
| 3 | [`03-integration-contract.md`](./03-integration-contract.md) | 다 만든 뒤 **어디에·어떻게 꽂는지** |
| 4 | [`04-team-integration-guide.md`](./04-team-integration-guide.md) | **팀 공유·연동 가이드** — 환경변수·DB·curl·모바일 연결 스니펫·실행법 |

배경 제품 스펙: [`../2026-12-06-levelup-planner-design.md`](../2026-12-06-levelup-planner-design.md) §7 Assistant  
이전 초안 가이드: [`../2026-12-06-llm-assistant-owner-guide.md`](../2026-12-06-llm-assistant-owner-guide.md) (이 패키지가 최신 인계본)

---

## 30초 요약

```text
[Assistant 탭]
    → assistantClient.chat()
        → (가능하면) POST /v1/assistant/chat   ← 당신 구역
        → (안 되면)  로컬 규칙 intent/reply   ← 이미 있음
    → proposal 카드
    → 사용자 확인
    → ScheduleContext.add()                   ← 건드리지 말 것
```

- **당신:** Orchestrator + LLM + tools + 프롬프트 + 평가  
- **기존 팀:** Schedule 정본, 규칙 폴백, UI proposal 게이트  
- **성공:** 키 없으면 오늘과 동일 / 키 있으면 추천만 똑똑해짐 / 확인 전 일정 불변  

질문·스키마 변경은 `03-integration-contract.md`의 계약 버전을 올리고 팀에 알린 뒤 진행하세요.
