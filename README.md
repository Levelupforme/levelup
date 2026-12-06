# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 9–12 (현재)

- **9** Lv3 주간 / Lv5 월·연 계획 세션 (`/plan/week`, `/plan/month`)
- **10** Google Calendar **내보내기** (`POST /v1/calendar/google/export`, scope `calendar.events` — 재연동 필요)
- **11** 원격 푸시 토큰 등록 (`POST /v1/push/register`, 부팅 시 Expo push token)
- **12** 홈 위젯 스냅샷 브리지 (AsyncStorage `levelup.widget.snapshot.v1`)

### 실행 / 테스트

```bash
cd apps/mobile && npm install && npm start
cd apps/mobile && npm test
cd apps/api && npm test
```

API DB 마이그레이션 (푸시 토큰 컬럼):

```bash
cd apps/api && npx prisma migrate deploy
```

## Docs

- [`docs/superpowers/specs/2026-12-06-phase9-12-followups-design.md`](docs/superpowers/specs/2026-12-06-phase9-12-followups-design.md)
- [`docs/superpowers/plans/2026-12-06-phase9-plan-sessions.md`](docs/superpowers/plans/2026-12-06-phase9-plan-sessions.md)
- [`docs/superpowers/plans/2026-12-06-phase10-12-followups.md`](docs/superpowers/plans/2026-12-06-phase10-12-followups.md)
