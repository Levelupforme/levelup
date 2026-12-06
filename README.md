# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 9 (현재)

Lv3 **주간 계획 세션** / Lv5 **월·연 계획 세션** — Stats CTA + 일요일 점검 후 다음 주 링크.

- `/plan/week` — 다음 주(월–일) 드래프트 일괄 저장
- `/plan/month` — 이번 달 마일스톤 + 연간 목표
- 해금 전에는 잠금 안내만 표시

### 이어질 작업

- Phase 10: Google Calendar 쓰기
- Phase 11: 원격 푸시
- Phase 12: 네이티브 홈 위젯

### 실행 / 테스트

```bash
cd apps/mobile && npm install && npm start
cd apps/mobile && npm test
cd apps/api && npm test
```

## Docs

- [`docs/superpowers/specs/2026-12-06-phase9-12-followups-design.md`](docs/superpowers/specs/2026-12-06-phase9-12-followups-design.md)
- [`docs/superpowers/plans/2026-12-06-phase9-plan-sessions.md`](docs/superpowers/plans/2026-12-06-phase9-plan-sessions.md)
