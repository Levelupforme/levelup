# LevelUp Phase 1 — Schedule Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expo 앱에 soft UI 셸(Home / Calendar / Assistant / Stats / +)과 로컬 일정 CRUD·오늘 체크인·진행률 링을 동작시켜, 시안 느낌의 일정 코어를 먼저 손에 잡히게 만든다.

**Architecture:** 단일 Expo(React Native) 앱 + 순수 TypeScript 도메인 모듈. Phase 1은 서버 없이 `AsyncStorage`로 일정을 저장한다. UI는 시안 soft UI 토큰을 따르고, 일정 상태·이행률 계산은 UI와 분리된 `src/domain`에서 테스트한다.

**Tech Stack:** Expo SDK 52+, React Native, TypeScript, Expo Router (tabs), AsyncStorage, Jest 또는 `node:test`로 도메인 단위 테스트, Pretendard(가능하면) 또는 시스템 폰트 폴백.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md`
- Soft UI: 밝은 배경, soft shadow 카드, soft blue / lavender / peach, 완료=그린·진행=블루·남음=그레이
- 하단 탭: Home / Calendar / Assistant / Stats + 중앙 `+`
- Phase 1 비포함: Google Calendar, 푸시, GPS, 퀘스트, LLM Assistant 실연동, 계정, XP 실로직(플레이스홀더 UI만)
- 일정 이행률 스트릭 기준은 스펙상 70%이나 Phase 1에서는 **오늘 진행률 표시·체크인만** 구현 (스트릭 저장은 Phase 2)
- 커밋은 사용자 요청 시에만 수행하지 말고, 이 플랜 Task 끝 Step의 commit은 에이전트가 수행할 것 (플랜 실행 중). 단 사용자가 “커밋 금지”를 말하면 건너뛴다.
- 한국어 UI 카피 사용

## Roadmap (이 문서 밖 후속 플랜)

| Phase | 내용 |
|---|---|
| **1 (본 문서)** | Expo 셸 + 일정 CRUD + Home/Calendar + 체크인 |
| 2 | XP/레벨/스트릭/캐릭터 UI·도메인 |
| 3 | 회고·주간 점검·성장일기 |
| 4 | API/DB + Google Calendar + 알림 |
| 5 | 퀘스트·GPS·포인트 정산 |
| 6 | Assistant LLM + 친구/위젯 |

---

## File Structure (Phase 1)

```text
apps/mobile/
  app/
    _layout.tsx                 # Root providers
    (tabs)/
      _layout.tsx               # Tab bar + center +
      index.tsx                 # Home
      calendar.tsx
      assistant.tsx             # Placeholder
      stats.tsx                 # Placeholder
    add.tsx                     # Modal: create schedule
  src/
    theme/
      tokens.ts                 # Colors, radii, shadows
    domain/
      schedule.ts               # Types + pure helpers
      progress.ts               # Today completion rate
    storage/
      scheduleStore.ts          # AsyncStorage load/save
    components/
      SoftCard.tsx
      ProgressRing.tsx
      ScheduleRow.tsx
      WeekStrip.tsx
      Timeline.tsx
      TabBarPlus.tsx
  package.json
  app.json
  tsconfig.json
```

---

### Task 1: Expo 앱 스캐폴드

**Files:**
- Create: `apps/mobile/package.json`
- Create: `apps/mobile/app.json`
- Create: `apps/mobile/tsconfig.json`
- Create: `apps/mobile/babel.config.js`
- Create: `apps/mobile/app/_layout.tsx`
- Create: `apps/mobile/App.tsx` (Expo Router 사용 시 엔트리는 `expo-router/entry` — `package.json` main으로 지정)
- Create: `package.json` (repo root workspace optional — Phase 1은 `apps/mobile`만으로도 충분. root에 README 스크립트만 둬도 됨)
- Create: `README.md`

**Interfaces:**
- Consumes: none
- Produces: runnable Expo app at `apps/mobile`

- [ ] **Step 1: Create Expo app with TypeScript and Expo Router**

Run from repo root:

```bash
npx create-expo-app@latest apps/mobile --template tabs
```

If interactive prompts appear, choose defaults that include TypeScript. After creation, ensure `apps/mobile/package.json` has:

```json
{
  "main": "expo-router/entry",
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "web": "expo start --web",
    "test": "node --experimental-strip-types --test src/domain/**/*.test.ts"
  }
}
```

- [ ] **Step 2: Add root README**

Create `README.md`:

```markdown
# LevelUp

플래너 나키우기 모바일 앱 (Expo).

## Phase 1

```bash
cd apps/mobile
npm install
npm start
```

Spec: `docs/superpowers/specs/2026-12-06-levelup-planner-design.md`
```

- [ ] **Step 3: Verify app starts**

```bash
cd apps/mobile && npm install && npx expo export --platform web --output-dir /tmp/levelup-web-export
```

Expected: export completes without TypeScript errors (or `npx tsc --noEmit` passes if configured).

- [ ] **Step 4: Commit**

```bash
git add apps/mobile README.md
git commit -m "chore: scaffold Expo mobile app for LevelUp phase 1"
```

---

### Task 2: Design tokens + SoftCard

**Files:**
- Create: `apps/mobile/src/theme/tokens.ts`
- Create: `apps/mobile/src/components/SoftCard.tsx`
- Create: `apps/mobile/src/theme/tokens.test.ts`

**Interfaces:**
- Consumes: none
- Produces: `colors`, `radii`, `shadows` from `tokens.ts`; `SoftCard` props `{ children, style? }`

- [ ] **Step 1: Write failing token test**

Create `apps/mobile/src/theme/tokens.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { colors } from './tokens.ts';

test('soft palette exposes required status colors', () => {
  assert.equal(typeof colors.background, 'string');
  assert.equal(typeof colors.card, 'string');
  assert.equal(typeof colors.accentBlue, 'string');
  assert.equal(typeof colors.lavender, 'string');
  assert.equal(typeof colors.peach, 'string');
  assert.equal(typeof colors.completed, 'string');
  assert.equal(typeof colors.inProgress, 'string');
  assert.equal(typeof colors.remaining, 'string');
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/mobile && node --experimental-strip-types --test src/theme/tokens.test.ts
```

Expected: FAIL — cannot find module `./tokens.ts`

- [ ] **Step 3: Implement tokens and SoftCard**

`apps/mobile/src/theme/tokens.ts`:

```ts
export const colors = {
  background: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1C1C1E',
  textMuted: '#8E8E93',
  accentBlue: '#5B8CFF',
  lavender: '#C7B8FF',
  peach: '#FFC6A8',
  completed: '#34C759',
  inProgress: '#5B8CFF',
  remaining: '#C7C7CC',
  danger: '#FF3B30',
  tabInactive: '#A0A4B8',
} as const;

export const radii = {
  card: 20,
  pill: 999,
  plus: 28,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#A8B0D0',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
} as const;
```

`apps/mobile/src/components/SoftCard.tsx`:

```tsx
import { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii, shadows } from '../theme/tokens';

export function SoftCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: 16,
    ...shadows.soft,
  },
});
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/mobile && node --experimental-strip-types --test src/theme/tokens.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/theme apps/mobile/src/components/SoftCard.tsx
git commit -m "feat: add soft UI tokens and SoftCard"
```

---

### Task 3: Schedule domain types + helpers

**Files:**
- Create: `apps/mobile/src/domain/schedule.ts`
- Create: `apps/mobile/src/domain/schedule.test.ts`
- Create: `apps/mobile/src/domain/progress.ts`
- Create: `apps/mobile/src/domain/progress.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `ScheduleItem` type
  - `createScheduleItem(input): ScheduleItem`
  - `schedulesForDay(items, dayISO): ScheduleItem[]`
  - `toggleComplete(item): ScheduleItem`
  - `todayProgress(items, dayISO): { total, completed, inProgress, left, rate }`
  - `rate` is `completed / total` or `0` if total=0; streak threshold constant `STREAK_THRESHOLD = 0.7` exported for later phases

- [ ] **Step 1: Write failing domain tests**

`apps/mobile/src/domain/schedule.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem, schedulesForDay, toggleComplete } from './schedule.ts';

test('createScheduleItem assigns id and pending status', () => {
  const item = createScheduleItem({
    title: 'Gym',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T07:30:00.000Z',
    endsAt: '2026-12-06T08:30:00.000Z',
  });
  assert.ok(item.id.length > 0);
  assert.equal(item.status, 'pending');
  assert.equal(item.title, 'Gym');
});

test('schedulesForDay filters by local calendar day of startsAt', () => {
  const a = createScheduleItem({
    title: 'A',
    kind: 'event',
    category: 'work',
    startsAt: '2026-12-06T01:00:00.000Z',
    endsAt: '2026-12-06T02:00:00.000Z',
  });
  const b = createScheduleItem({
    title: 'B',
    kind: 'task',
    category: 'personal',
    startsAt: '2026-12-07T01:00:00.000Z',
    endsAt: '2026-12-07T02:00:00.000Z',
  });
  const day = schedulesForDay([a, b], '2026-12-06');
  assert.equal(day.length, 1);
  assert.equal(day[0]?.title, 'A');
});

test('toggleComplete flips pending to completed', () => {
  const item = createScheduleItem({
    title: 'Notes',
    kind: 'task',
    category: 'work',
    startsAt: '2026-12-06T10:00:00.000Z',
    endsAt: '2026-12-06T10:30:00.000Z',
  });
  const done = toggleComplete(item);
  assert.equal(done.status, 'completed');
  assert.equal(toggleComplete(done).status, 'pending');
});
```

`apps/mobile/src/domain/progress.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem } from './schedule.ts';
import { STREAK_THRESHOLD, todayProgress } from './progress.ts';

test('STREAK_THRESHOLD is 70 percent', () => {
  assert.equal(STREAK_THRESHOLD, 0.7);
});

test('todayProgress computes rate from completed over total', () => {
  const a = createScheduleItem({
    title: 'A',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T08:00:00.000Z',
    endsAt: '2026-12-06T09:00:00.000Z',
  });
  const b = {
    ...createScheduleItem({
      title: 'B',
      kind: 'event',
      category: 'work',
      startsAt: '2026-12-06T10:00:00.000Z',
      endsAt: '2026-12-06T11:00:00.000Z',
    }),
    status: 'completed' as const,
  };
  const p = todayProgress([a, b], '2026-12-06');
  assert.equal(p.total, 2);
  assert.equal(p.completed, 1);
  assert.equal(p.left, 1);
  assert.equal(p.rate, 0.5);
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/mobile && node --experimental-strip-types --test src/domain/*.test.ts
```

Expected: FAIL — modules not found

- [ ] **Step 3: Implement domain**

`apps/mobile/src/domain/schedule.ts`:

```ts
import { randomUUID } from 'node:crypto';

export type ScheduleKind = 'event' | 'task';
export type ScheduleCategory = 'personal' | 'work';
export type ScheduleStatus = 'pending' | 'in_progress' | 'completed' | 'partial' | 'missed' | 'skipped';

export type ScheduleItem = {
  id: string;
  title: string;
  kind: ScheduleKind;
  category: ScheduleCategory;
  startsAt: string;
  endsAt: string;
  status: ScheduleStatus;
};

export type CreateScheduleInput = {
  title: string;
  kind: ScheduleKind;
  category: ScheduleCategory;
  startsAt: string;
  endsAt: string;
};

function dayKeyFromInstant(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createScheduleItem(input: CreateScheduleInput): ScheduleItem {
  return {
    id: randomUUID(),
    title: input.title.trim(),
    kind: input.kind,
    category: input.category,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    status: 'pending',
  };
}

export function schedulesForDay(items: ScheduleItem[], dayISO: string): ScheduleItem[] {
  return items
    .filter((item) => dayKeyFromInstant(item.startsAt) === dayISO)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function toggleComplete(item: ScheduleItem): ScheduleItem {
  return {
    ...item,
    status: item.status === 'completed' ? 'pending' : 'completed',
  };
}
```

Note: React Native / Expo may not expose `node:crypto.randomUUID`. If so, replace with:

```ts
function newId(): string {
  return `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
```

Use `newId()` in `createScheduleItem` for RN compatibility; keep tests passing.

`apps/mobile/src/domain/progress.ts`:

```ts
import { ScheduleItem, schedulesForDay } from './schedule.ts';

export const STREAK_THRESHOLD = 0.7;

export function todayProgress(items: ScheduleItem[], dayISO: string) {
  const dayItems = schedulesForDay(items, dayISO);
  const total = dayItems.length;
  const completed = dayItems.filter((i) => i.status === 'completed').length;
  const inProgress = dayItems.filter((i) => i.status === 'in_progress').length;
  const left = total - completed - inProgress;
  const rate = total === 0 ? 0 : completed / total;
  return { total, completed, inProgress, left, rate };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/mobile && node --experimental-strip-types --test src/domain/*.test.ts
```

Expected: PASS  
If `node:crypto` fails under strip-types, switch to `newId()` as noted.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/domain
git commit -m "feat: add schedule and progress domain helpers"
```

---

### Task 4: AsyncStorage schedule store

**Files:**
- Create: `apps/mobile/src/storage/scheduleStore.ts`
- Create: `apps/mobile/src/storage/scheduleStore.test.ts` (in-memory fake for Node tests)
- Modify: `apps/mobile/package.json` — add `@react-native-async-storage/async-storage` dependency

**Interfaces:**
- Consumes: `ScheduleItem` from domain
- Produces:
  - `ScheduleRepository` with `load(): Promise<ScheduleItem[]>`, `save(items): Promise<void>`
  - `createMemoryScheduleRepository(): ScheduleRepository` for tests
  - `createAsyncScheduleRepository(): ScheduleRepository` for app

- [ ] **Step 1: Install AsyncStorage**

```bash
cd apps/mobile && npx expo install @react-native-async-storage/async-storage
```

- [ ] **Step 2: Write failing repository test**

`apps/mobile/src/storage/scheduleStore.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { createScheduleItem } from '../domain/schedule.ts';
import { createMemoryScheduleRepository } from './scheduleStore.ts';

test('memory repository round-trips items', async () => {
  const repo = createMemoryScheduleRepository();
  const item = createScheduleItem({
    title: 'Lunch',
    kind: 'event',
    category: 'personal',
    startsAt: '2026-12-06T12:00:00.000Z',
    endsAt: '2026-12-06T13:00:00.000Z',
  });
  await repo.save([item]);
  const loaded = await repo.load();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0]?.title, 'Lunch');
});
```

- [ ] **Step 3: Run test — expect fail**

```bash
cd apps/mobile && node --experimental-strip-types --test src/storage/scheduleStore.test.ts
```

- [ ] **Step 4: Implement store**

`apps/mobile/src/storage/scheduleStore.ts`:

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScheduleItem } from '../domain/schedule';

const KEY = 'levelup.schedules.v1';

export type ScheduleRepository = {
  load: () => Promise<ScheduleItem[]>;
  save: (items: ScheduleItem[]) => Promise<void>;
};

export function createMemoryScheduleRepository(seed: ScheduleItem[] = []): ScheduleRepository {
  let items = [...seed];
  return {
    async load() {
      return [...items];
    },
    async save(next) {
      items = [...next];
    },
  };
}

export function createAsyncScheduleRepository(): ScheduleRepository {
  return {
    async load() {
      const raw = await AsyncStorage.getItem(KEY);
      if (!raw) return [];
      return JSON.parse(raw) as ScheduleItem[];
    },
    async save(items) {
      await AsyncStorage.setItem(KEY, JSON.stringify(items));
    },
  };
}
```

- [ ] **Step 5: Run test — expect pass**

```bash
cd apps/mobile && node --experimental-strip-types --test src/storage/scheduleStore.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/package.json apps/mobile/package-lock.json apps/mobile/src/storage
git commit -m "feat: add schedule persistence repository"
```

---

### Task 5: Schedule context + ProgressRing + ScheduleRow

**Files:**
- Create: `apps/mobile/src/state/ScheduleContext.tsx`
- Create: `apps/mobile/src/components/ProgressRing.tsx`
- Create: `apps/mobile/src/components/ScheduleRow.tsx`
- Modify: `apps/mobile/app/_layout.tsx` — wrap with `ScheduleProvider`

**Interfaces:**
- Consumes: domain + repository
- Produces: `useSchedule()` → `{ items, add, toggle, dayISO, setDayISO, progress }`

- [ ] **Step 1: Implement ScheduleContext**

`apps/mobile/src/state/ScheduleContext.tsx`:

```tsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { CreateScheduleInput, ScheduleItem, createScheduleItem, toggleComplete } from '../domain/schedule';
import { todayProgress } from '../domain/progress';
import { createAsyncScheduleRepository } from '../storage/scheduleStore';

type ScheduleContextValue = {
  items: ScheduleItem[];
  dayISO: string;
  setDayISO: (day: string) => void;
  add: (input: CreateScheduleInput) => Promise<void>;
  toggle: (id: string) => Promise<void>;
  progress: ReturnType<typeof todayProgress>;
  ready: boolean;
};

const ScheduleContext = createContext<ScheduleContextValue | null>(null);
const repo = createAsyncScheduleRepository();

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [dayISO, setDayISO] = useState(localDayISO);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    repo.load().then((loaded) => {
      setItems(loaded);
      setReady(true);
    });
  }, []);

  const persist = useCallback(async (next: ScheduleItem[]) => {
    setItems(next);
    await repo.save(next);
  }, []);

  const add = useCallback(async (input: CreateScheduleInput) => {
    const item = createScheduleItem(input);
    await persist([...items, item]);
  }, [items, persist]);

  const toggle = useCallback(async (id: string) => {
    await persist(items.map((item) => (item.id === id ? toggleComplete(item) : item)));
  }, [items, persist]);

  const progress = useMemo(() => todayProgress(items, dayISO), [items, dayISO]);

  const value = { items, dayISO, setDayISO, add, toggle, progress, ready };
  return <ScheduleContext.Provider value={value}>{children}</ScheduleContext.Provider>;
}

export function useSchedule() {
  const ctx = useContext(ScheduleContext);
  if (!ctx) throw new Error('useSchedule requires ScheduleProvider');
  return ctx;
}
```

- [ ] **Step 2: Implement ProgressRing and ScheduleRow**

`ProgressRing`: SVG or View-based ring showing `rate` (0–1) and center label `${total} tasks for today` style counts for completed / in progress / left.

`ScheduleRow`: soft card row with left accent bar (green if completed else blue), title, time range, checkbox toggling `onToggle`.

(Implement visually to match soft UI; keep props typed.)

- [ ] **Step 3: Wrap root layout**

In `app/_layout.tsx`, wrap children with `ScheduleProvider`.

- [ ] **Step 4: Manual check**

```bash
cd apps/mobile && npx tsc --noEmit
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/state apps/mobile/src/components apps/mobile/app/_layout.tsx
git commit -m "feat: wire schedule context and home list components"
```

---

### Task 6: Tab shell matching 시안

**Files:**
- Modify: `apps/mobile/app/(tabs)/_layout.tsx`
- Modify: `apps/mobile/app/(tabs)/index.tsx` (Home)
- Modify: `apps/mobile/app/(tabs)/calendar.tsx` (or create if named differently)
- Create/Modify: `apps/mobile/app/(tabs)/assistant.tsx`
- Create/Modify: `apps/mobile/app/(tabs)/stats.tsx`
- Create: `apps/mobile/app/add.tsx` (modal)
- Create: `apps/mobile/src/components/WeekStrip.tsx`
- Create: `apps/mobile/src/components/Timeline.tsx`

**Interfaces:**
- Consumes: `useSchedule`, theme, components
- Produces: navigable 4 tabs + modal add flow

- [ ] **Step 1: Configure tabs**

Tabs labels (한국어): 홈 / 캘린더 / 어시스턴트 / 통계. Center floating `+` opens `/add` modal (`presentation: 'modal'`).

Inactive icon color `colors.tabInactive`, active `colors.accentBlue`. Soft white tab bar with top shadow.

- [ ] **Step 2: Home screen**

- Greeting: `좋은 아침` / `좋은 오후` / `좋은 저녁` by hour + placeholder name `친구`
- Category chips: 전체 / Personal / Work (filter `category`)
- `ProgressRing` with today’s progress
- List `schedulesForDay` via `ScheduleRow` + `toggle`
- Empty state: “오늘의 일정을 추가해 보세요”

- [ ] **Step 3: Calendar screen**

- Month label + WeekStrip (7 days, selected day filled dark circle, dots for days with items)
- Timeline list for selected day (hour gutter optional; cards with time)
- Red now-line if selected day is today
- Toggle placeholder control for Day/Week/Month — Phase 1: Day timeline + week strip only; Month can show simple month grid selecting a day

- [ ] **Step 4: Assistant & Stats placeholders**

Assistant: soft gradient background + “곧 대화형 추천이 도착해요” card.  
Stats: cards linking mentally to 회고/퀘스트/도감 — “Phase 2+” copy.

- [ ] **Step 5: Add modal**

Form fields: title, kind (event/task), category, start, end. On save call `add(...)` then `router.back()`. Validate end > start and non-empty title.

- [ ] **Step 6: Visual pass on web or iOS simulator**

```bash
cd apps/mobile && npm run web
```

Expected: can add a schedule, see it on Home, toggle complete, see ring update, see it on Calendar day.

- [ ] **Step 7: Commit**

```bash
git add apps/mobile/app apps/mobile/src/components
git commit -m "feat: soft UI tabs with home calendar and add schedule"
```

---

### Task 7: Seed sample data + polish polish

**Files:**
- Modify: `apps/mobile/src/state/ScheduleContext.tsx` — optional first-run seed if empty
- Modify: Home/Calendar styles for spacing to match 시안 density
- Modify: `README.md` — Phase 1 run + test commands

- [ ] **Step 1: First-run seed**

If `load()` returns `[]`, seed 2–3 sample items for today (Gym, Breakfast, Meeting notes) so UI matches 시안 demos. Set a flag `levelup.seeded.v1` in AsyncStorage so it runs once.

- [ ] **Step 2: Run all domain/storage tests**

```bash
cd apps/mobile && node --experimental-strip-types --test src/theme/*.test.ts src/domain/*.test.ts src/storage/*.test.ts
```

Expected: all PASS

- [ ] **Step 3: Update README with test command and Phase roadmap pointer**

- [ ] **Step 4: Commit**

```bash
git add apps/mobile README.md
git commit -m "feat: seed sample day and finish phase 1 shell polish"
```

---

## Spec coverage (Phase 1 self-review)

| Spec area | In Phase 1? |
|---|---|
| Soft UI + tabs + center + | Yes (Tasks 2, 6) |
| Schedule CRUD + day/week visual | Yes (CRUD + day/week strip; full month light) |
| Check-in toggle + progress ring | Yes |
| Google Calendar / notifications | No → Phase 4 |
| XP/level/character/streak persist | No → Phase 2 (threshold constant only) |
| Reviews / growth diary | No → Phase 3 |
| Quests / GPS / points | No → Phase 5 |
| Assistant LLM | Placeholder only → Phase 6 |
| Friends / widget | No → Phase 6 |

## Placeholder scan

No TBD steps; deferred product areas are explicitly out of Phase 1 and listed in Roadmap.

## Type consistency

- `ScheduleItem`, `CreateScheduleInput`, `ScheduleRepository`, `todayProgress`, `STREAK_THRESHOLD` names are stable across tasks.
