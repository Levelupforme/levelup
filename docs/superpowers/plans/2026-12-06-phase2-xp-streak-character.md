# LevelUp Phase 2 — XP / Streak / Character Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로컬(AsyncStorage)에서 체크인 → XP/레벨, 일 이행률 ≥70% 스트릭, 캐릭터 컨디션·리액션·유착도·도감 기초를 동작시키고 Home/Stats에 soft UI로 노출한다.

**Architecture:** Phase 1 Schedule 도메인 위에 순수 TS 도메인(`xp`, `streak`, `character`) + `progressStore` + `ProgressContext`를 둔다. 일정 토글이 XP 지급/회수와 연동되고, 앱 기동 시 미정산 날짜를 스트릭으로 settle한다. 서버·회고·퀘스트·성장일기는 제외.

**Tech Stack:** Expo / React Native / TypeScript / Expo Router / AsyncStorage / `node --experimental-strip-types --test` (기존 Phase 1 테스트 방식)

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md` §5
- Soft UI 유지 (라벤더→피치 그라데이션, soft card, 중앙 +)
- 스트릭 임계값: **이행률 ≥ 0.7** (`STREAK_THRESHOLD` 재사용)
- XP는 **레벨만**, 포인트는 Phase 2에서 잔액 표시만(소모/퀘스트 개설비는 Phase 5)
- Phase 2 비포함: 회고·주간점검·성장일기(P3), API/캘린더(P4), 퀘스트·GPS(P5), LLM/친구/네이티브 위젯(P6)
- 한국어 UI 카피
- 플랜 Task 끝 commit Step은 에이전트가 수행한다 (사용자가 “커밋 금지”면 건너뛴다)
- Worktree: `.worktrees/phase2-xp-streak` 브랜치 `phase2-xp-streak`에서 작업. main에 남아 있는 soft UI polish(uncommitted)는 브랜치에 먼저 포함한다

## Locked Numbers (스펙 §11 확정)

### 레벨 곡선 (누적 XP 하한)

| Level | Cumulative XP |
|---|---|
| 1 | 0 |
| 2 | 100 |
| 3 | 250 |
| 4 | 450 |
| 5 | 700 |
| 6 | 1000 |
| 7 | 1400 |
| 8 | 1900 |
| 9 | 2500 |
| 10 | 3200 |

Lv10 이상은 곡선 `(level-9)*800` 추가 누적 (Lv11=4000, Lv12=4800 …).

### 해금 표 (UI/도메인 공통)

| Level | Unlock id | Label |
|---|---|---|
| 1 | `daily_plan` | 일간 계획 · 캘린더 보기 |
| 1 | `basic_skin` | 기본 스킨/스티커 |
| 3 | `weekly_plan` | 주간 계획 세션 |
| 4 | `quest_join` | 퀘스트 참가 |
| 5 | `month_year_plan` | 월·연 계획 세션 |
| 6 | `quest_create_1` | 퀘스트 1개 개설 |
| 7 | `quest_create_2` | 개설 수 증가 |
| 8 | `quest_parallel` | 동시 참가 수 증가 |
| 9 | `friend_invite` | 친구 초대 · 추가 꾸미기 |

### XP / 유착도 지급

| Event | XP | Bond |
|---|---|---|
| Self check-in complete | +10 | +1 |
| Undo check-in (같은 일정) | −10 (floor 0) | 0 |
| Day settle rate ≥ 0.7 | +20 | +2 |
| Streak milestone 3/7/14/30 | +15 / +30 / +50 / +80 | +3 |

자가 체크인만 Phase 2 구현 (일정 연동/GPS XP는 후속).

### 컨디션 (오늘 이행률)

| Rate | Condition |
|---|---|
| `< 0.3` | `sleepy` |
| `< 0.7` | `ok` |
| `< 0.9` | `happy` |
| `≥ 0.9` | `glow` |

---

## File Structure (Phase 2)

```text
apps/mobile/
  src/
    domain/
      progress.ts              # existing STREAK_THRESHOLD + todayProgress
      xp.ts                    # NEW: curve, award, levelFromXp, unlocks
      xp.test.ts
      streak.ts                # NEW: settleDay, milestones
      streak.test.ts
      character.ts             # NEW: condition, reaction, bond apply
      character.test.ts
    storage/
      progressStore.ts         # NEW: ProgressProfile AsyncStorage
      progressStore.test.ts
    state/
      ProgressContext.tsx      # NEW
      ScheduleContext.tsx      # MODIFY: call progress on toggle / boot settle
    components/
      CharacterCard.tsx        # NEW: Home soft card
      XpBar.tsx                # NEW
      UnlockList.tsx           # NEW: Stats
  app/
    _layout.tsx                # MODIFY: wrap ProgressProvider
    (tabs)/
      index.tsx                # MODIFY: CharacterCard + reaction toast line
      stats.tsx                # MODIFY: XP/streak/codex/unlocks
```

---

### Task 0: Soft UI polish을 phase2 브랜치에 포함

**Files:**
- Existing dirty tree under `apps/mobile/` (ScreenBackdrop, tab bar, tokens, etc.)

**Interfaces:**
- Consumes: none
- Produces: clean `phase2-xp-streak` branch containing current soft UI + Phase 1

- [ ] **Step 1: Create worktree branch from main and bring uncommitted polish**

```bash
cd /Users/chris/Desktop/Develop/vibecoding/levelup
git status -sb
# Create branch worktree
git worktree add -b phase2-xp-streak .worktrees/phase2-xp-streak main
# Copy uncommitted polish into worktree (main working tree has the edits)
rsync -a --exclude node_modules --exclude .expo apps/mobile/ .worktrees/phase2-xp-streak/apps/mobile/
cd .worktrees/phase2-xp-streak
```

- [ ] **Step 2: Commit polish baseline**

```bash
git add apps/mobile
git commit -m "$(cat <<'EOF'
style: soft UI gradient, center FAB, and custom tab bar

EOF
)"
```

- [ ] **Step 3: Verify app still typechecks**

```bash
cd apps/mobile && npx tsc --noEmit
```

Expected: no errors in Phase 2 files (pre-existing ExternalLink noise OK if already present).

---

### Task 1: XP 도메인

**Files:**
- Create: `apps/mobile/src/domain/xp.ts`
- Create: `apps/mobile/src/domain/xp.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `XP_CHECKIN = 10`, `XP_DAY_STREAK = 20`, `XP_MILESTONES`
  - `levelFromXp(xp: number): number`
  - `xpToNextLevel(xp: number): { level, intoLevel, need, progress }`
  - `applyXp(currentXp: number, delta: number): number`
  - `unlocksForLevel(level: number): { id: string; label: string; level: number }[]`
  - `isUnlocked(level: number, unlockId: string): boolean`

- [ ] **Step 1: Write failing tests**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyXp,
  isUnlocked,
  levelFromXp,
  unlocksForLevel,
  xpToNextLevel,
} from './xp.ts';

test('levelFromXp uses cumulative thresholds', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(99), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(250), 3);
  assert.equal(levelFromXp(3200), 10);
  assert.equal(levelFromXp(4000), 11);
});

test('applyXp never goes below 0', () => {
  assert.equal(applyXp(5, -10), 0);
  assert.equal(applyXp(5, 10), 15);
});

test('xpToNextLevel reports progress into current level', () => {
  const p = xpToNextLevel(100);
  assert.equal(p.level, 2);
  assert.equal(p.intoLevel, 0);
  assert.equal(p.need, 150);
});

test('unlocksForLevel includes weekly_plan at 3', () => {
  const ids = unlocksForLevel(3).map((u) => u.id);
  assert.ok(ids.includes('weekly_plan'));
  assert.equal(isUnlocked(2, 'weekly_plan'), false);
  assert.equal(isUnlocked(3, 'weekly_plan'), true);
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd apps/mobile && npm test -- src/domain/xp.test.ts
```

- [ ] **Step 3: Implement `xp.ts`**

```ts
export const XP_CHECKIN = 10;
export const XP_DAY_STREAK = 20;
export const XP_MILESTONES: Record<number, number> = {
  3: 15,
  7: 30,
  14: 50,
  30: 80,
};

const CUMULATIVE = [0, 0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

export type Unlock = { id: string; label: string; level: number };

export const UNLOCK_TABLE: Unlock[] = [
  { id: 'daily_plan', label: '일간 계획 · 캘린더 보기', level: 1 },
  { id: 'basic_skin', label: '기본 스킨/스티커', level: 1 },
  { id: 'weekly_plan', label: '주간 계획 세션', level: 3 },
  { id: 'quest_join', label: '퀘스트 참가', level: 4 },
  { id: 'month_year_plan', label: '월·연 계획 세션', level: 5 },
  { id: 'quest_create_1', label: '퀘스트 1개 개설', level: 6 },
  { id: 'quest_create_2', label: '개설 수 증가', level: 7 },
  { id: 'quest_parallel', label: '동시 참가 수 증가', level: 8 },
  { id: 'friend_invite', label: '친구 초대 · 추가 꾸미기', level: 9 },
];

export function cumulativeXpForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level <= 10) return CUMULATIVE[level];
  return CUMULATIVE[10] + (level - 10) * 800;
}

export function levelFromXp(xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (cumulativeXpForLevel(level + 1) <= safe) level += 1;
  return level;
}

export function applyXp(currentXp: number, delta: number): number {
  return Math.max(0, currentXp + delta);
}

export function xpToNextLevel(xp: number) {
  const level = levelFromXp(xp);
  const floor = cumulativeXpForLevel(level);
  const next = cumulativeXpForLevel(level + 1);
  const need = next - floor;
  const intoLevel = xp - floor;
  return { level, intoLevel, need, progress: need === 0 ? 1 : intoLevel / need };
}

export function unlocksForLevel(level: number): Unlock[] {
  return UNLOCK_TABLE.filter((u) => u.level <= level);
}

export function isUnlocked(level: number, unlockId: string): boolean {
  const row = UNLOCK_TABLE.find((u) => u.id === unlockId);
  return !!row && level >= row.level;
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
cd apps/mobile && npm test -- src/domain/xp.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/domain/xp.ts apps/mobile/src/domain/xp.test.ts
git commit -m "feat: add XP level curve and unlock table"
```

---

### Task 2: Streak 도메인

**Files:**
- Create: `apps/mobile/src/domain/streak.ts`
- Create: `apps/mobile/src/domain/streak.test.ts`
- Modify: none for `progress.ts` (reuse `STREAK_THRESHOLD`)

**Interfaces:**
- Consumes: `STREAK_THRESHOLD` from `./progress.ts`
- Produces:
  - `StreakState = { current, longest, lastSettledDayISO: string | null, claimedMilestones: number[] }`
  - `settleStreak(state, dayISO, rate): { state: StreakState; didIncrement: boolean; newMilestones: number[] }`
  - `MILESTONE_DAYS = [3,7,14,30]`

- [ ] **Step 1: Write failing tests**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { initialStreakState, settleStreak } from './streak.ts';

test('settleStreak increments when rate >= 0.7', () => {
  const r = settleStreak(initialStreakState(), '2026-12-05', 0.7);
  assert.equal(r.state.current, 1);
  assert.equal(r.state.longest, 1);
  assert.equal(r.didIncrement, true);
  assert.equal(r.state.lastSettledDayISO, '2026-12-05');
});

test('settleStreak resets when rate below threshold', () => {
  const base = settleStreak(initialStreakState(), '2026-12-04', 1).state;
  const r = settleStreak(base, '2026-12-05', 0.5);
  assert.equal(r.state.current, 0);
  assert.equal(r.state.longest, 1);
  assert.equal(r.didIncrement, false);
});

test('settleStreak is idempotent for same day', () => {
  const once = settleStreak(initialStreakState(), '2026-12-05', 1).state;
  const twice = settleStreak(once, '2026-12-05', 1);
  assert.equal(twice.state.current, 1);
  assert.equal(twice.didIncrement, false);
});

test('milestones fire once at 3', () => {
  let state = initialStreakState();
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
    state = settleStreak(state, day, 1).state;
  }
  const hit = settleStreak(initialStreakState(), '2026-12-01', 1);
  // build to 3:
  let s = initialStreakState();
  let last = settleStreak(s, '2026-12-01', 1);
  last = settleStreak(last.state, '2026-12-02', 1);
  last = settleStreak(last.state, '2026-12-03', 1);
  assert.deepEqual(last.newMilestones, [3]);
  assert.ok(last.state.claimedMilestones.includes(3));
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
cd apps/mobile && npm test -- src/domain/streak.test.ts
```

- [ ] **Step 3: Implement `streak.ts`**

```ts
import { STREAK_THRESHOLD } from './progress.ts';

export const MILESTONE_DAYS = [3, 7, 14, 30] as const;

export type StreakState = {
  current: number;
  longest: number;
  lastSettledDayISO: string | null;
  claimedMilestones: number[];
};

export function initialStreakState(): StreakState {
  return { current: 0, longest: 0, lastSettledDayISO: null, claimedMilestones: [] };
}

export function settleStreak(state: StreakState, dayISO: string, rate: number) {
  if (state.lastSettledDayISO === dayISO) {
    return { state, didIncrement: false, newMilestones: [] as number[] };
  }
  const success = rate >= STREAK_THRESHOLD;
  const current = success ? state.current + 1 : 0;
  const longest = Math.max(state.longest, current);
  const newMilestones = success
    ? MILESTONE_DAYS.filter((d) => current >= d && !state.claimedMilestones.includes(d))
    : [];
  return {
    state: {
      current,
      longest,
      lastSettledDayISO: dayISO,
      claimedMilestones: [...state.claimedMilestones, ...newMilestones],
    },
    didIncrement: success,
    newMilestones,
  };
}
```

- [ ] **Step 4: Run — expect PASS**

```bash
cd apps/mobile && npm test -- src/domain/streak.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/domain/streak.ts apps/mobile/src/domain/streak.test.ts
git commit -m "feat: add streak settle and milestone helpers"
```

---

### Task 3: Character 도메인

**Files:**
- Create: `apps/mobile/src/domain/character.ts`
- Create: `apps/mobile/src/domain/character.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `CharacterCondition = 'sleepy' | 'ok' | 'happy' | 'glow'`
  - `conditionFromRate(rate: number): CharacterCondition`
  - `reactionFor(event: 'checkin' | 'undo' | 'streak' | 'levelup'): string`
  - `applyBond(bond: number, delta: number): number`
  - `STICKER_BY_MILESTONE: Record<number, string>`

- [ ] **Step 1: Write failing tests**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBond, conditionFromRate, reactionFor } from './character.ts';

test('conditionFromRate thresholds', () => {
  assert.equal(conditionFromRate(0), 'sleepy');
  assert.equal(conditionFromRate(0.5), 'ok');
  assert.equal(conditionFromRate(0.7), 'happy');
  assert.equal(conditionFromRate(0.95), 'glow');
});

test('reactionFor returns Korean one-liners', () => {
  assert.match(reactionFor('checkin'), /./);
  assert.match(reactionFor('levelup'), /./);
});

test('applyBond floors at 0', () => {
  assert.equal(applyBond(1, -5), 0);
});
```

- [ ] **Step 2: Run — FAIL then implement**

```ts
export type CharacterCondition = 'sleepy' | 'ok' | 'happy' | 'glow';

export const STICKER_BY_MILESTONE: Record<number, string> = {
  3: 'sticker_spark',
  7: 'sticker_flame',
  14: 'sticker_moon',
  30: 'sticker_crown',
};

export function conditionFromRate(rate: number): CharacterCondition {
  if (rate < 0.3) return 'sleepy';
  if (rate < 0.7) return 'ok';
  if (rate < 0.9) return 'happy';
  return 'glow';
}

export function reactionFor(event: 'checkin' | 'undo' | 'streak' | 'levelup'): string {
  switch (event) {
    case 'checkin':
      return '잘했어! 오늘도 한 칸 올라갔어요.';
    case 'undo':
      return '괜찮아, 다시 하면 돼.';
    case 'streak':
      return '연속 달성! 불꽃이 커졌어요.';
    case 'levelup':
      return '레벨 업! 새로운 길이 열렸어요.';
  }
}

export function applyBond(bond: number, delta: number): number {
  return Math.max(0, bond + delta);
}

export function conditionEmoji(c: CharacterCondition): string {
  switch (c) {
    case 'sleepy':
      return '😴';
    case 'ok':
      return '🙂';
    case 'happy':
      return '😊';
    case 'glow':
      return '🌟';
  }
}

export function conditionLabel(c: CharacterCondition): string {
  switch (c) {
    case 'sleepy':
      return '졸린 중';
    case 'ok':
      return '평온';
    case 'happy':
      return '신남';
    case 'glow':
      return '반짝';
  }
}
```

- [ ] **Step 3: Tests PASS + Commit**

```bash
cd apps/mobile && npm test -- src/domain/character.test.ts
git add apps/mobile/src/domain/character.ts apps/mobile/src/domain/character.test.ts
git commit -m "feat: add character condition reaction and bond helpers"
```

---

### Task 4: ProgressProfile 저장소

**Files:**
- Create: `apps/mobile/src/storage/progressStore.ts`
- Create: `apps/mobile/src/storage/progressStore.test.ts`

**Interfaces:**
- Consumes: streak/character types conceptually (inline in profile)
- Produces:
  - `ProgressProfile` type
  - `createEmptyProfile(): ProgressProfile`
  - `parseStoredProfile(raw: string | null): ProgressProfile`
  - `createMemoryProgressRepository` / `createAsyncProgressRepository`
  - Key: `levelup.progress.v1`

```ts
export type ProgressProfile = {
  xp: number;
  points: number;
  bond: number;
  streak: {
    current: number;
    longest: number;
    lastSettledDayISO: string | null;
    claimedMilestones: number[];
  };
  awardedCheckins: string[]; // `${dayISO}:${scheduleId}`
  stickers: string[];
  lastReaction: string | null;
};
```

- [ ] **Step 1: Tests for parse corrupt/empty + memory repo roundtrip**
- [ ] **Step 2: Implement store mirroring `scheduleStore.ts` style**
- [ ] **Step 3: Commit**

```bash
git add apps/mobile/src/storage/progressStore.ts apps/mobile/src/storage/progressStore.test.ts
git commit -m "feat: add AsyncStorage progress profile repository"
```

---

### Task 5: ProgressContext + Schedule 연동

**Files:**
- Create: `apps/mobile/src/state/ProgressContext.tsx`
- Modify: `apps/mobile/app/_layout.tsx` — wrap `ProgressProvider` outside or inside `ScheduleProvider` (Progress needs schedule for settle → put Progress inside Schedule, or pass items)
- Modify: `apps/mobile/src/state/ScheduleContext.tsx` — after toggle, invoke progress hook callback **or** have ProgressContext subscribe to items

**Preferred wiring:**
- `ScheduleProvider` keeps toggle as-is
- `ProgressProvider` uses `useSchedule()`, watches `items`, and exposes `profile`, `level`, `condition`, `onCheckinAward` called from a wrapped toggle

Cleaner approach for this codebase:
1. Add optional `onToggleComplete?: (item, becameCompleted) => void` inside ScheduleContext toggle
2. ProgressProvider registers effect: on mount settle missing days; provides `applyCheckin(scheduleId, dayISO, completed)`

**Concrete API:**

```ts
type ProgressContextValue = {
  profile: ProgressProfile;
  ready: boolean;
  level: number;
  xpProgress: ReturnType<typeof xpToNextLevel>;
  condition: CharacterCondition;
  applyCheckin: (scheduleId: string, dayISO: string, completed: boolean) => Promise<void>;
  settleIfNeeded: (dayISO: string, rate: number) => Promise<void>;
};
```

- [ ] **Step 1: Implement ProgressContext with load/save**
- [ ] **Step 2: On toggle in Home/Calendar — call `applyCheckin` after `toggle`**
  - Award key `${dayISO}:${id}`; if already awarded and undo → remove + XP−10
  - If new complete → XP+10, bond+1, set lastReaction
  - If level increased → reaction levelup
- [ ] **Step 3: On Progress ready + Schedule ready — for each day from `lastSettledDayISO+1` through yesterday, compute `todayProgress` and `settleStreak`; apply day XP/bond/milestones/stickers**
- [ ] **Step 4: Manual smoke: toggle Gym → XP 10; toggle off → XP 0**
- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/state/ProgressContext.tsx apps/mobile/app/_layout.tsx apps/mobile/src/state/ScheduleContext.tsx apps/mobile/app/\(tabs\)/index.tsx apps/mobile/app/\(tabs\)/calendar.tsx
git commit -m "feat: wire check-in XP awards and streak settle on boot"
```

---

### Task 6: Home Character / XP UI

**Files:**
- Create: `apps/mobile/src/components/XpBar.tsx`
- Create: `apps/mobile/src/components/CharacterCard.tsx`
- Modify: `apps/mobile/app/(tabs)/index.tsx`

**UI:**
- SoftCard under chips (or above progress ring): emoji + condition label + streak days + XP bar (Lv N · into/need)
- If `lastReaction` set, show one muted line under card (clears on next navigation optional — keep until next event)

- [ ] **Step 1: Implement XpBar + CharacterCard with tokens/shadows**
- [ ] **Step 2: Mount on Home; wire `applyCheckin` into ScheduleRow toggles**
- [ ] **Step 3: Visual check on web**
- [ ] **Step 4: Commit**

```bash
git add apps/mobile/src/components/XpBar.tsx apps/mobile/src/components/CharacterCard.tsx apps/mobile/app/\(tabs\)/index.tsx
git commit -m "feat: show character condition XP bar and streak on home"
```

---

### Task 7: Stats — 레벨/스트릭/도감/해금

**Files:**
- Create: `apps/mobile/src/components/UnlockList.tsx`
- Modify: `apps/mobile/app/(tabs)/stats.tsx`

**UI replace placeholders:**
1. SoftCard: Lv · XP bar · points 잔액 · bond
2. SoftCard: 현재 스트릭 / 최장 스트릭
3. SoftCard: 스티커 도감 (ids → 한글 라벨 맵)
4. UnlockList: locked rows muted, unlocked accent

- [ ] **Step 1: Implement UnlockList**
- [ ] **Step 2: Rewrite stats.tsx (remove Phase 2+ placeholder copy)**
- [ ] **Step 3: Commit**

```bash
git add apps/mobile/src/components/UnlockList.tsx apps/mobile/app/\(tabs\)/stats.tsx
git commit -m "feat: stats screen for XP streak codex and unlocks"
```

---

### Task 8: 통합 검증 + 브랜치 리뷰 준비

**Files:** none new

- [ ] **Step 1: Run full domain tests**

```bash
cd apps/mobile && npm test
```

Expected: all PASS

- [ ] **Step 2: `npx tsc --noEmit`**
- [ ] **Step 3: Manual checklist**
  - Home shows character card
  - Toggle complete → XP + reaction
  - Stats shows unlock table
  - Gradient + center + still intact
- [ ] **Step 4: No extra commit unless fixes needed**

---

## Spec coverage (self-review)

| Spec item | Task |
|---|---|
| XP vs points (XP non-spend) | T1 + profile.points display only T7 |
| Check-in XP differential (self only) | T1/T5 |
| Level unlock table | T1/T7 |
| Condition / reaction / bond | T3/T5/T6 |
| Codex stickers + longest streak | T2/T5/T7 |
| Streak ≥70% | T2/T5 |
| Growth diary | **out** → Phase 3 |
| Quests/GPS/widget native | **out** |

## Placeholder scan

None intentional. Milestone sticker art = id strings only (no image assets required).
