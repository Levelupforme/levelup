# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 5 (현재)

퀘스트 개설/참가/정산 + GPS 체류 인증. 포인트 개설비 50 + 기본 스테이크 30. Lv4 참가 / Lv6 개설.

### API

```bash
cd apps/api
cp .env.example .env   # DATABASE_URL, JWT_SECRET 설정 (실비밀은 git에 넣지 말 것)
docker compose up -d   # 저장소 루트에서 Postgres :5433
npx prisma migrate dev
npm run dev            # http://localhost:8787
```

- 헬스: `GET /health` → `{ "ok": true }`
- 동기화: `GET/PUT /v1/quests` (schedules/progress/reviews와 동일 LWW)
- GPS: `POST /v1/gps/dwell` `{ samples, place }` → `{ ok, satisfied }`

### Mobile

```bash
cd apps/mobile
npm install
# 선택: EXPO_PUBLIC_API_URL=http://localhost:8787
npm start
```

통계 탭 → 퀘스트. 일정 완료 시 제목이 퀘스트 힌트와 맞으면 주간 인증이 올라갑니다. 장소형은 상세 화면에서 체류 시뮬 인증 가능.

### 테스트

```bash
cd apps/api && npm test
cd apps/mobile && npm test
```

## Docs

- 스펙: [`docs/superpowers/specs/2026-12-06-levelup-planner-design.md`](docs/superpowers/specs/2026-12-06-levelup-planner-design.md)
- Phase 5 플랜: [`docs/superpowers/plans/2026-12-06-phase5-quests-gps.md`](docs/superpowers/plans/2026-12-06-phase5-quests-gps.md)
