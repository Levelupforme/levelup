# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 7 (현재)

도감(스킨·스티커·스트릭·일기) · 홈 위젯 요약 카드 · 표시 이름 프로필.

### Mobile

```bash
cd apps/mobile
npm install
npm start
```

- 홈: 위젯 카드 + 인사말에 표시 이름
- 아바타 → 프로필(이름 수정)
- 통계 → 도감 열기

### API

Phase 4–6과 동일 (`apps/api`, docker postgres, prisma migrate).

### 테스트

```bash
cd apps/mobile && npm test
cd apps/api && npm test
```

## Docs

- 스펙: [`docs/superpowers/specs/2026-12-06-levelup-planner-design.md`](docs/superpowers/specs/2026-12-06-levelup-planner-design.md)
- Phase 7 플랜: [`docs/superpowers/plans/2026-12-06-phase7-codex-widget.md`](docs/superpowers/plans/2026-12-06-phase7-codex-widget.md)
