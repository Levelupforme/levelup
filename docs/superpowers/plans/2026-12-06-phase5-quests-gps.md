# LevelUp Phase 5 — Quests / GPS / Points Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 포인트 스테이크 퀘스트(개설·참가·회차 인증·정산)와 장소형 GPS 체류 인증을 붙이고, 기존 포인트 잔액을 퀘스트 경제와 연결한다.

**Architecture:** 모바일 순수 도메인(`quest`, `gps`, `settlement`) + AsyncStorage `questStore` + `QuestContext`. Schedule 체크인/GPS 통과가 회차 카운트를 올린다. API는 Phase 4 패턴으로 `questsJson` 문서 sync + `POST /v1/gps/dwell` 검증. MVP는 **로컬 디바이스 1인 기준 퀘스트**도 허용하되, 스키마는 다인 참가·정산을 전제한다(친구 초대 UI는 Phase 6).

**Tech Stack:** 기존 Expo / Hono / Prisma / Zod / `node --test`. GPS: `expo-location` (foreground). 포인트는 `ProgressContext.applyReward`.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md` §5.1, §5.3, §6
- Schedule이 정본. 퀘스트 회차는 일정 완료(+장소형이면 GPS)에 종속
- Soft UI / notched tab dock 유지
- Phase 5 비포함: 친구 초대·소셜 피드(P6), Assistant LLM, 원격 푸시, 현금 스테이크, 인증샷→영상
- 시크릿은 `.env`만. 채팅·커밋·README에 실값 금지
- Worktree: `.worktrees/phase5-quests-gps` / branch `phase5-quests-gps`
- 각 Task 끝 commit은 에이전트가 수행

## Locked Decisions

| Topic | Choice |
|---|---|
| 개설비 | **50** 포인트 (개설자) |
| 기본 스테이크 | **30** 포인트 (참가자 각자; 개설자도 참가 시 스테이크) |
| 기간 | 7 ~ 90일 (ISO day 기준) |
| 규칙 | `timesPerWeek` (1–7) — 주 단위 충족 주차 수 ≥ 필요 주 수면 성공 |
| 개설 한도 | Lv6:1 / Lv7:2 / Lv8+:3 동시 개설 |
| 동시 참가 | Lv4–6:1 / Lv7:2 / Lv8+:3 |
| GPS 기본 | 체류 **15분**, 반경 **100m** |
| GPS 판정 | 클라이언트가 샘플 배열 제출 → 서버(또는 로컬 순수함수)가 연속 체류 검증. 오프라인 시 로컬 판정 후 sync |
| 정산 | 성공자끼리 스테이크 풀 균등 분배(내림), 나머지 burn. **전원 실패 → 전액 burn** |
| Sync | `GET/PUT /v1/quests` JSON document (Phase 4 sync와 동일 LWW) |
| UI 진입 | Stats 탭에 퀘스트 카드 + `/quest` · `/quest/[id]` · `/quest/new` 스택 화면 |

## File Structure

```text
apps/mobile/src/domain/
  quest.ts              # types, create/join gates, weekly progress
  quest.test.ts
  gpsDwell.ts           # haversine + dwell window check
  gpsDwell.test.ts
  settlement.ts         # stake pool split / burn
  settlement.test.ts
apps/mobile/src/storage/
  questStore.ts
  questStore.test.ts
apps/mobile/src/state/
  QuestContext.tsx
apps/mobile/src/location/
  dwellTracker.ts       # expo-location sampling helper (thin)
apps/mobile/app/
  quest/index.tsx
  quest/new.tsx
  quest/[id].tsx
apps/mobile/app/(tabs)/stats.tsx   # quest entry + points balance
apps/api/prisma/schema.prisma      # User.questsJson + questsUpdatedAt
apps/api/src/routes/
  sync.ts               # add quests document
  gps.ts                # POST /v1/gps/dwell
  gps.test.ts
docs/superpowers/plans/2026-12-06-phase5-quests-gps.md
```

---

### Task 0: Plan commit + baseline

**Files:** this plan

- [ ] Commit plan on `phase5-quests-gps`
- [ ] Confirm mobile `npm test` and api `npm test` still green on branch tip
- [ ] Remove merged `phase4-api-calendar` worktree from main repo (cleanup)

---

### Task 1: Quest domain — types, gates, weekly progress

**Files:**
- Create: `apps/mobile/src/domain/quest.ts`
- Create: `apps/mobile/src/domain/quest.test.ts`

```ts
export const QUEST_CREATE_FEE = 50;
export const QUEST_DEFAULT_STAKE = 30;
export const QUEST_MIN_DAYS = 7;
export const QUEST_MAX_DAYS = 90;

export type QuestKind = 'place' | 'checklist';
export type QuestStatus = 'open' | 'active' | 'settled' | 'cancelled';

export type QuestParticipant = {
  userId: string;
  stake: number;
  joinedAt: string;
  weekHits: Record<string, number>; // weekStartMondayISO → count
  success?: boolean;
};

export type Quest = {
  id: string;
  title: string;
  kind: QuestKind;
  status: QuestStatus;
  ownerId: string;
  startDayISO: string;
  endDayISO: string;
  timesPerWeek: number;
  createFee: number;
  defaultStake: number;
  place?: { lat: number; lng: number; radiusM: number; dwellMinutes: number };
  scheduleTitleHint?: string;
  participants: QuestParticipant[];
  settledAt?: string;
  payouts?: Record<string, number>;
  createdAt: string;
};

export function canCreateQuest(level: number, activeOwnedCount: number): boolean;
export function canJoinQuest(level: number, activeJoinedCount: number): boolean;
export function requiredSuccessfulWeeks(startDayISO: string, endDayISO: string): number;
export function participantSucceeded(q: Quest, p: QuestParticipant): boolean;
export function recordWeekHit(q: Quest, userId: string, dayISO: string): Quest;
```

- [ ] Write failing tests for fee constants, level gates, week hit counting, success rule
- [ ] Implement until green
- [ ] Commit `feat: add quest domain gates and weekly progress`

---

### Task 2: GPS dwell pure functions

**Files:**
- Create: `apps/mobile/src/domain/gpsDwell.ts`
- Create: `apps/mobile/src/domain/gpsDwell.test.ts`

```ts
export type GeoSample = { lat: number; lng: number; atMs: number };

export function haversineMeters(a: GeoSample, b: { lat: number; lng: number }): number;
export function dwellSatisfied(
  samples: GeoSample[],
  place: { lat: number; lng: number; radiusM: number; dwellMinutes: number },
  nowMs?: number,
): boolean;
```

규칙: 반경 안 샘플만 남긴 뒤, **연속 구간**의 (last−first) ≥ dwellMinutes. 갭 > 2분이면 구간 리셋.

- [ ] Tests: inside/outside, short stay, interrupted stay, success
- [ ] Implement
- [ ] Commit `feat: add GPS dwell verification helpers`

---

### Task 3: Settlement pure functions

**Files:**
- Create: `apps/mobile/src/domain/settlement.ts`
- Create: `apps/mobile/src/domain/settlement.test.ts`

```ts
export function settleQuest(q: Quest): {
  quest: Quest;
  payouts: Record<string, number>;
  burned: number;
};
```

- 스테이크 합 = pool
- 성공자 0명 → payouts 전부 0, burned = pool, status settled
- 성공자 N명 → floor(pool/N) each, remainder burned
- `participant.success` 플래그 확정 후 payouts 기록

- [ ] Tests for all-fail, 1 winner, uneven split remainder
- [ ] Implement
- [ ] Commit `feat: add quest stake settlement`

---

### Task 4: questStore + QuestContext

**Files:**
- Create: `apps/mobile/src/storage/questStore.ts` (+ test)
- Create: `apps/mobile/src/state/QuestContext.tsx`
- Modify: `apps/mobile/app/_layout.tsx` (provider)
- Modify: `apps/mobile/src/api/sync.ts` / `syncPlan.ts` / `syncApply.ts` (quests doc)
- Modify: `apps/mobile/src/state/ProgressContext.tsx` — expose enough for fee/stake debit/credit

API shape (mobile):
- `createQuest(input)` → debit createFee (+ stake if owner auto-joins), persist
- `joinQuest(id, stake?)` → debit stake
- `verifyCheckin(questId, dayISO)` for checklist kind (ties to schedule complete later)
- `verifyPlaceDwell(questId, samples)` → gpsDwell then week hit
- `settleIfDue(nowDayISO)` — endDay 지나면 settle + apply payouts as points

- [ ] Store roundtrip tests
- [ ] Context wired; boot hydrate
- [ ] Commit `feat: persist quests and wire QuestContext`

---

### Task 5: API quests sync + GPS route

**Files:**
- Modify: `apps/api/prisma/schema.prisma` (+ migration)
- Modify: `apps/api/src/routes/sync.ts` (+ tests) for `/v1/quests`
- Create: `apps/api/src/routes/gps.ts` (+ test) — body `{ samples, place }` → `{ ok, satisfied }` using shared logic (duplicate small pure fn in api or import from a tiny shared package; **MVP: copy `gpsDwell` into `apps/api/src/domain/gpsDwell.ts`**)

- [ ] Migration adds `questsJson Json?` `questsUpdatedAt DateTime?`
- [ ] Sync routes mirror schedules
- [ ] GPS endpoint auth required
- [ ] Commit `feat: sync quests and verify GPS dwell on API`

---

### Task 6: Quest UI screens

**Files:**
- Create: `apps/mobile/app/quest/index.tsx` (list open/active/settled)
- Create: `apps/mobile/app/quest/new.tsx` (title, kind, days, timesPerWeek, place optional)
- Create: `apps/mobile/app/quest/[id].tsx` (progress, join/settle/GPS CTA)
- Modify: `apps/mobile/app/(tabs)/stats.tsx` — points balance + “퀘스트” entry
- Soft UI cards; level-lock copy when below Lv4/Lv6

- [ ] Manual: create checklist quest, join, record hit, settle
- [ ] Commit `feat: add quest screens and stats entry`

---

### Task 7: Schedule bridge + integration verify

**Files:**
- Modify: `apps/mobile/src/state/ScheduleContext.tsx` or QuestContext listener — when item toggled `done` and title/category matches linked quest, call `recordWeekHit`
- Modify: README Phase 5 section (no secrets)

- [ ] Mobile + API tests green
- [ ] README run notes for quests/GPS
- [ ] Commit `feat: link schedule checkins to quest week hits`

---

## Done when

- [ ] Domain tests cover gates, dwell, settlement
- [ ] Quests sync round-trip on API
- [ ] User can create/join/authenticate/settle a quest and see points move
- [ ] Place quest can pass/fail dwell with sample data
- [ ] Soft UI shell unchanged (notched dock intact)
