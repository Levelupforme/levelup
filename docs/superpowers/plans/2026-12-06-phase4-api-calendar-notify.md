# LevelUp Phase 4 — API / DB / Calendar / Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로컬 전용 앱을 **오프라인 우선 + 서버 동기화**로 확장한다. Node API + PostgreSQL에 일정/진행/회고를 올리고, 로컬 알림을 붙이며, Google Calendar **가져오기** 스캐폴드(환경변수 있을 때 동작)를 제공한다.

**Architecture:** `apps/api` (Hono + TypeScript + Prisma + Postgres). 모바일은 AsyncStorage를 캐시로 유지하고 `SyncClient`가 부트/변경 시 push·pull. 인증은 **디바이스 기반 anonymous user** (설치당 `deviceId` → JWT). Google Calendar는 OAuth refresh 토큰을 user에 저장 후 events.list import → Schedule로 변환. 푸시는 Phase 4에서 **로컬 알림만** (원격 푸시 서버는 후속).

**Tech Stack:** Hono, Prisma, PostgreSQL, Zod, jose (JWT), Expo `expo-notifications`, `expo-secure-store` (토큰), `expo-device` (deviceId)

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md` §8
- Schedule이 정본. 서버 스키마도 schedule 중심
- Soft UI / 기존 탭 셸 유지
- Phase 4 비포함: 퀘스트·GPS 정산(P5), Assistant LLM·친구(P6), 원격 APNs/FCM 서버, 캘린더 **쓰기**(가져오기만)
- 시크릿은 `.env` / `.env.local`만, 채팅·커밋·README에 실값 금지
- 플랜 Task 끝 commit은 에이전트가 수행
- Worktree: `.worktrees/phase4-api-calendar` / branch `phase4-api-calendar`

## Locked Decisions

| Topic | Choice |
|---|---|
| API framework | Hono on Node |
| ORM | Prisma |
| Auth | `POST /v1/auth/device` with `{ deviceId }` → `{ token, userId }` JWT HS256 |
| Sync | `GET/PUT /v1/schedules`, `GET/PUT /v1/progress`, `GET/PUT /v1/reviews` (full document replace with `updatedAt` / last-write-wins for MVP) |
| Notifications | Local only: schedule start −15m (default) |
| Google Calendar | Read-only import; env `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI`; without env, endpoints return 501 |

## File Structure

```text
apps/api/
  package.json
  tsconfig.json
  prisma/schema.prisma
  prisma/migrations/...
  src/
    index.ts
    env.ts
    db.ts
    auth/jwt.ts
    routes/auth.ts
    routes/schedules.ts
    routes/progress.ts
    routes/reviews.ts
    routes/calendar.ts
    middleware/auth.ts
  .env.example
apps/mobile/
  src/api/
    client.ts
    sync.ts
  src/notifications/
    scheduleNotifications.ts
  app/_layout.tsx          # init notifications + sync boot
  ...
docs/superpowers/plans/2026-12-06-phase4-api-calendar-notify.md
```

---

### Task 0: Worktree + plan commit

- [ ] Create worktree branch from main
- [ ] Commit this plan file
- [ ] `npm install` in apps/api after scaffold

---

### Task 1: API scaffold + health

**Files:** create `apps/api/*` minimal Hono server

- [ ] `package.json` scripts: `dev`, `build`, `start`, `test`
- [ ] `GET /health` → `{ ok: true }`
- [ ] Commit `feat: scaffold LevelUp API with health endpoint`

---

### Task 2: Prisma schema + migrate

```prisma
model User {
  id        String   @id @default(cuid())
  deviceId  String   @unique
  createdAt DateTime @default(now())
  schedulesJson Json?
  progressJson  Json?
  reviewsJson   Json?
  schedulesUpdatedAt DateTime?
  progressUpdatedAt  DateTime?
  reviewsUpdatedAt   DateTime?
  googleRefreshToken String?
  googleCalendarId   String?
}
```

MVP stores mobile documents as JSON blobs (fast parity with AsyncStorage). Relational normalize is Phase 4.1 follow-up if needed.

- [ ] `.env.example` with `DATABASE_URL`, `JWT_SECRET`
- [ ] Docker-compose optional `postgres:16` for local — include `docker-compose.yml` at repo root or `apps/api`
- [ ] Commit `feat: add Prisma user sync document schema`

---

### Task 3: Device auth + JWT middleware

- [ ] `POST /v1/auth/device` body `{ deviceId: string }` upserts User, returns `{ token, userId }`
- [ ] `Authorization: Bearer` middleware
- [ ] Domain/unit tests with memory or vitest/node:test
- [ ] Commit `feat: add device auth and JWT middleware`

---

### Task 4: Sync routes (schedules/progress/reviews)

- [ ] PUT replaces document + bumps `*UpdatedAt`
- [ ] GET returns `{ data, updatedAt }` or 404 empty `{ data: null, updatedAt: null }`
- [ ] Auth required
- [ ] Commit `feat: add schedule progress review sync endpoints`

---

### Task 5: Mobile API client + sync

- [ ] `EXPO_PUBLIC_API_URL` (default `http://localhost:8787`)
- [ ] SecureStore token + deviceId
- [ ] `syncPushAll` / `syncPullAll` — pull if server newer, else push (compare updatedAt; store local `meta.updatedAt` in AsyncStorage keys)
- [ ] Wire boot in root layout after providers ready (fire-and-forget, don't block UI)
- [ ] After local persist of schedules/progress/reviews, debounce push 1s
- [ ] Commit `feat: sync mobile documents with API`

---

### Task 6: Local notifications

- [ ] `expo-notifications` permission request
- [ ] On schedule change / boot: cancel+reschedule notifications for upcoming items (next 7 days), trigger `startsAt - 15 minutes`
- [ ] Commit `feat: schedule local reminders for upcoming events`

---

### Task 7: Google Calendar import scaffold

- [ ] `GET /v1/calendar/google/start` → auth URL (501 if env missing)
- [ ] `GET /v1/calendar/google/callback` → store refresh token
- [ ] `POST /v1/calendar/google/import` → fetch events next 14d, merge into schedulesJson (tag `source: google`)
- [ ] Mobile Stats or Settings SoftCard “Google 캘린더 가져오기” opens auth URL / calls import when linked
- [ ] Commit `feat: scaffold Google Calendar read import`

---

### Task 8: Integration verify

- [ ] API tests pass; mobile domain tests still pass
- [ ] Manual: API up + docker postgres → device auth → sync roundtrip
- [ ] README Phase 4 section (no secrets)

---

## Spec coverage

| Spec | Task |
|---|---|
| API Node+TS | T1 |
| Postgres users/schedules/reviews… | T2 (JSON docs MVP) |
| Auth/profile baseline | T3 |
| Schedule sync | T4–T5 |
| Notifications | T6 |
| Google Calendar import | T7 |
| Calendar write / remote push / quests | out |
