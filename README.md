# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 4 (현재)

### API

```bash
cd apps/api
cp .env.example .env   # DATABASE_URL, JWT_SECRET 설정 (실비밀은 git에 넣지 말 것)
docker compose up -d   # 저장소 루트에서 Postgres :5433
npx prisma migrate dev
npm run dev            # http://localhost:8787
```

헬스 체크: `GET /health` → `{ "ok": true }`

### Mobile

```bash
cd apps/mobile
npm install
# 선택: EXPO_PUBLIC_API_URL=http://localhost:8787
npm start
```

부트 시 디바이스 인증 + 일정/진행/회고 동기화. 로컬 알림은 시작 15분 전.

Google 캘린더 가져오기는 API `.env`에 `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI`가 있을 때만 동작합니다. 없으면 `501`.

### 테스트

```bash
cd apps/api && npm test
cd apps/mobile && npm test
```

## Docs

- 스펙: [`docs/superpowers/specs/2026-12-06-levelup-planner-design.md`](docs/superpowers/specs/2026-12-06-levelup-planner-design.md)
- Phase 4 플랜: [`docs/superpowers/plans/2026-12-06-phase4-api-calendar-notify.md`](docs/superpowers/plans/2026-12-06-phase4-api-calendar-notify.md)
