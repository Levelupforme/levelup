# LevelUp Phase 3 — Review / Weekly Check / Growth Diary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 하루 회고(계획률·이행률·정시율 + 메모), 일요일 주간 점검, 성장일기(≥90%·주 1회 랜덤·2줄 무료/포인트)를 로컬로 동작시키고 XP/포인트·캐릭터 리액션과 연결한다.

**Architecture:** 순수 도메인(`review`, `weeklyCheck`, `growthDiary`) + AsyncStorage 저장소 + Context 확장. Schedule이 정본, 회고/일기는 종속. Phase 2 `ProgressContext`에 회고·일기 보상 훅을 추가한다. 서버·퀘스트·GPS·LLM 제외.

**Tech Stack:** Expo / RN / TypeScript / Expo Router / AsyncStorage / `node --experimental-strip-types --test`

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md` §4.3–4.4, §5.5
- Soft UI 유지, 한국어 카피
- 이행률: `completed / (total - skipped)` — `skipped`는 분모에서 제외. `partial`·`missed`는 미완료
- 정시율: `completedAt`이 `endsAt` 이하(또는 같음)인 완료 수 / 완료 수. 완료 시각 없으면 정시 아님으로 셈
- 성장일기 조건: 그날 이행률 **≥ 0.9**, **주당 랜덤 1일**만 작성 가능, **2줄 무료**, 추가 줄은 포인트 소모
- Phase 3 비포함: 인증샷→영상, 퀘스트, GPS, API, Assistant LLM, 친구
- 플랜 Task 끝 commit은 에이전트가 수행 (사용자가 커밋 금지하면 스킵)
- Worktree: `.worktrees/phase3-review-diary` / branch `phase3-review-diary`

## Locked Numbers

| Event | XP | Points | Bond |
|---|---|---|---|
| Daily review submit | +25 | +5 | +2 |
| Weekly check (Sunday) submit | +40 | +10 | +3 |
| Growth diary submit (base) | +15 | 0 | +2 |
| Extra diary line beyond 2 | 0 | −3 each (floor 0 → block) | 0 |

- `DIARY_RATE_THRESHOLD = 0.9`
- `DIARY_FREE_LINES = 2`
- `DIARY_POINTS_PER_EXTRA_LINE = 3`
- Random day: deterministic `pickDiaryDayISO(weekStartMondayISO, profileSeed)` — store `diaryWeekKey` + `diaryDayISO` in review store meta; regenerate only when week changes
- Week starts **Monday** local for diary week key; weekly check UI triggers on **Sunday**

## File Structure

```text
apps/mobile/
  src/domain/
    schedule.ts          # MODIFY: optional completedAt
    progress.ts          # MODIFY: exclude skipped from rate denom
    review.ts            # NEW
    weeklyCheck.ts       # NEW
    growthDiary.ts       # NEW
  src/storage/
    reviewStore.ts       # NEW: reviews + diaries + week meta
  src/state/
    ReviewContext.tsx    # NEW
    ProgressContext.tsx  # MODIFY: awardReview / awardDiary helpers or consume from ReviewContext
    ScheduleContext.tsx  # MODIFY: set completedAt on toggle
  src/components/
    ReviewSummaryCard.tsx
    DiaryEditor.tsx
  app/
    review.tsx           # NEW modal/screen daily review
    diary.tsx            # NEW growth diary
    (tabs)/stats.tsx     # MODIFY: link cards + recent reviews/diaries
    (tabs)/index.tsx     # MODIFY: CTA to review / diary when eligible
```

---

### Task 0: Worktree + baseline

- [ ] Create `.worktrees/phase3-review-diary` branch from `main`
- [ ] `npm install` in apps/mobile
- [ ] Commit empty or plan-only if needed: plan file already on main after merge — verify present

---

### Task 1: Schedule completedAt + progress skipped denom

**Files:**
- Modify: `apps/mobile/src/domain/schedule.ts`
- Modify: `apps/mobile/src/domain/schedule.test.ts`
- Modify: `apps/mobile/src/domain/progress.ts`
- Modify: `apps/mobile/src/domain/progress.test.ts`
- Modify: `apps/mobile/src/state/ScheduleContext.tsx` (toggle sets/clears `completedAt`)

**Interfaces:**
- `ScheduleItem.completedAt?: string | null`
- `toggleComplete(item, atISO?: string)` sets `completedAt` to `atISO` when completing, `null` when undoing
- `todayProgress` rate uses `eligible = dayItems.filter(i => i.status !== 'skipped')`

- [ ] **Step 1: Failing tests** for toggle completedAt and rate excluding skipped
- [ ] **Step 2: Implement**
- [ ] **Step 3: Pass + commit** `feat: track completedAt and exclude skipped from progress rate`

---

### Task 2: Review domain

**Files:**
- Create: `apps/mobile/src/domain/review.ts`
- Create: `apps/mobile/src/domain/review.test.ts`

**Produces:**
```ts
export type DayMetrics = {
  planRate: number;       // totalEligible > 0 ? 1 : 0 for MVP (has plan)
  completionRate: number; // completed / eligible
  onTimeRate: number;     // onTimeCompleted / completed (0 if none)
  total: number;
  eligible: number;
  completed: number;
  onTimeCompleted: number;
};

export function computeDayMetrics(items: ScheduleItem[], dayISO: string): DayMetrics;
export type DailyReview = {
  dayISO: string;
  metrics: DayMetrics;
  memo: string;
  createdAt: string;
};
export function createDailyReview(input: { dayISO: string; items: ScheduleItem[]; memo: string; nowISO: string }): DailyReview;
```

Plan rate MVP lock: if `eligible >= 1` then `1`, else `0`. (슬롯 밀도는 후속)

- [ ] Tests + implement + commit `feat: add daily review metrics domain`

---

### Task 3: Weekly check + growth diary domains

**Files:**
- Create: `weeklyCheck.ts` + test
- Create: `growthDiary.ts` + test

**weeklyCheck:**
```ts
export function isSunday(dayISO: string): boolean;
export function weekRangeContaining(dayISO: string): { start: string; end: string }; // Mon–Sun
export type WeeklySummary = {
  weekStartISO: string;
  weekEndISO: string;
  avgCompletionRate: number;
  daysWithReviews: number;
  memo: string;
};
export function summarizeWeek(reviews: DailyReview[], weekStartISO: string, memo: string): WeeklySummary;
```

**growthDiary:**
```ts
export const DIARY_RATE_THRESHOLD = 0.9;
export const DIARY_FREE_LINES = 2;
export const DIARY_POINTS_PER_EXTRA_LINE = 3;

export function weekStartMondayISO(dayISO: string): string;
export function pickDiaryDayISO(weekStartISO: string, seed: string): string; // one of 7 days
export function lineCount(text: string): number; // non-empty lines
export function extraLineCost(lines: number): number;
export function canWriteDiary(args: {
  dayISO: string;
  completionRate: number;
  diaryDayISO: string;
  alreadyWrittenThisWeek: boolean;
}): boolean;
export type GrowthDiaryEntry = {
  dayISO: string;
  body: string;
  lines: number;
  pointsSpent: number;
  visibility: 'private' | 'public';
  createdAt: string;
};
```

`pickDiaryDayISO`: hash `weekStartISO + ':' + seed` → `dayOffset 0..6`.

- [ ] Tests + implement + commit `feat: add weekly check and growth diary domain`

---

### Task 4: reviewStore

**Files:**
- Create: `apps/mobile/src/storage/reviewStore.ts` + test

```ts
export type ReviewState = {
  seed: string; // stable device seed for diary day pick
  diaryWeekStartISO: string | null;
  diaryDayISO: string | null;
  reviews: DailyReview[];
  weeklyChecks: WeeklySummary[];
  diaries: GrowthDiaryEntry[];
};
KEY = 'levelup.reviews.v1'
```

Ensure diary day refreshed when `weekStartMondayISO(today) !== diaryWeekStartISO`.

- [ ] Commit `feat: add review AsyncStorage repository`

---

### Task 5: ReviewContext + Progress awards

**Files:**
- Create: `ReviewContext.tsx`
- Modify: `_layout.tsx` wrap provider inside Schedule+Progress
- Modify: `ProgressContext.tsx` expose `applyRewards({ xp, points, bond, reaction })` OR ReviewContext imports progress repo — **prefer** adding to ProgressContext:

```ts
applyReward: (delta: { xp?: number; points?: number; bond?: number; reaction?: string }) => Promise<void>;
```

ReviewContext methods:
- `submitDailyReview(dayISO, memo)`
- `submitWeeklyCheck(memo)`
- `submitDiary(body, visibility)`
- `diaryEligibleToday`, `metricsFor(dayISO)`, getters for lists

On submit: persist review store then `applyReward` with locked numbers; set character reaction (`reactionFor` extend with `'review' | 'diary'`).

- [ ] Extend `reactionFor` in character.ts + tests
- [ ] Commit `feat: wire review diary context and progress rewards`

---

### Task 6: UI screens

**Files:**
- Create: `app/review.tsx`, `app/diary.tsx`
- Create: `ReviewSummaryCard.tsx`, `DiaryEditor.tsx`
- Modify: `index.tsx` — buttons “오늘 회고” / 성장일기(eligible시)
- Modify: `stats.tsx` — recent reviews + diaries + Sunday weekly CTA

Routes: Stack screens `review`, `diary` (modal presentation if easy).

- [ ] Commit `feat: add daily review and growth diary screens`

---

### Task 7: Integration verify

- [ ] `npm test` all pass
- [ ] Manual: complete ≥90% day → diary CTA; submit review → XP+25 points+5; Sunday weekly card
- [ ] Soft UI / center + intact

---

## Spec coverage

| Spec | Task |
|---|---|
| Daily review metrics + memo + XP | T2/T5/T6 |
| Weekly Sunday check | T3/T5/T6 |
| Growth diary ≥90%, weekly random, 2 lines/points | T3/T4/T5/T6 |
| Skip policy in rate | T1 |
| On-time rate | T1/T2 |
| Auth shot video | out |
