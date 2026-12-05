# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 6 (현재)

규칙 기반 Assistant(조회·요약·빈 시간 제안 → 확인 후 일정 추가) + 친구 초대 코드/공개 프로필.

### API

```bash
cd apps/api
cp .env.example .env   # DATABASE_URL, JWT_SECRET (실비밀은 git에 넣지 말 것)
docker compose up -d   # 저장소 루트에서 Postgres :5433
npx prisma migrate dev
npm run dev            # http://localhost:8787
```

- `GET/PUT /v1/friends` — 친구 목록 문서 sync
- `PUT /v1/public/me` — 내 공개 프로필 게시 (auth)
- `GET /v1/public/:code` — 공개 프로필 조회 (no auth)
- `POST /v1/gps/dwell`, `GET/PUT /v1/quests` 등 Phase 4–5 유지

### Mobile

```bash
cd apps/mobile
npm install
# 선택: EXPO_PUBLIC_API_URL=http://localhost:8787
npm start
```

- Assistant 탭: 오늘/주 일정, 회고 요약, 빈 시간, `저녁 7시에 운동 넣어줘` → 확인 후 추가
- 통계 → 퀘스트 / 친구. 레벨이 낮으면 체험용 Lv9 부스트 버튼 사용

### 테스트

```bash
cd apps/api && npm test
cd apps/mobile && npm test
```

## Docs

- 스펙: [`docs/superpowers/specs/2026-12-06-levelup-planner-design.md`](docs/superpowers/specs/2026-12-06-levelup-planner-design.md)
- Phase 6 플랜: [`docs/superpowers/plans/2026-12-06-phase6-assistant-friends.md`](docs/superpowers/plans/2026-12-06-phase6-assistant-friends.md)
