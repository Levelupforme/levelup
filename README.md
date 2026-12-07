# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 20 (현재)

홈에 **다음 알림** (가장 가까운 15분 전 리마인더) 표시.

### LLM 개인화 비서 인계 & 팀 공유 가이드

- 인계 문서 패키지: [`docs/superpowers/specs/2026-12-07-assistant-llm-handoff/`](docs/superpowers/specs/2026-12-07-assistant-llm-handoff/README.md)
- 에이전트 설계 스펙: [`docs/superpowers/specs/2026-12-07-personal-assistant-agent-design.md`](docs/superpowers/specs/2026-12-07-personal-assistant-agent-design.md)
- 팀 공유·연동 가이드: [`docs/superpowers/specs/2026-12-07-assistant-llm-handoff/04-team-integration-guide.md`](docs/superpowers/specs/2026-12-07-assistant-llm-handoff/04-team-integration-guide.md)

### 실행 / 테스트

```bash
cd apps/mobile && npm test
cd apps/api && npm test

# 개인화 비서 로컬 대화 플레이그라운드 / 골든셋 평가
cd apps/api && npm run assistant:playground
cd apps/api && npm run assistant:eval -- --dry-run
```
