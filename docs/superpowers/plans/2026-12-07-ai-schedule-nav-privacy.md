# AI Schedule · Nav · Privacy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 하단 탭을 홈·캘린더·AI·통계·도전으로 바꾸고, 일정 생성은 AI 인터뷰→초안→컨펌만 허용하며, 설정에 민감정보 ON/OFF와 자주 가는 장소를 붙인다.

**Architecture:** 규칙 기반 도메인(`scheduleDraft`)이 자연어→슬롯·인터뷰 질문을 만들고, UI는 Assistant 탭에서 세션 상태를 그린다. 민감정보 플래그는 `privacyStore` + Context로 주입되어 OFF면 장소 개인화 질문/힌트를 막는다. LLM은 이 플랜에서 연결하지 않는다(동일 입출력 계약만 유지). 탭바는 FAB/`+` 없이 5등분 글래스 바로 교체하고, 도전 탭은 기존 `/quest`로 연결한다.

**Tech Stack:** Expo Router tabs, React Native, TypeScript, AsyncStorage, `node --experimental-strip-types --test` (기존 mobile 테스트 스크립트)

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-07-ai-schedule-nav-privacy-design.md`
- 탭 구성 고정: **홈 · 캘린더 · AI · 통계 · 도전** (`+` / FAB / ‘추가’ 탭 없음)
- 일정 저장은 **최종 컨펌 후에만** (`useSchedule().add`)
- UI 카피: **「AI로 일정 만들기」** (메모라는 말 쓰지 않음)
- 민감정보 OFF → 장소·주소·이동거리 **개인화 질문/사용 금지**; 저장 주소는 삭제하지 않고 미사용
- LLM 실연동 금지(이 플랜). 규칙 파서로 동일 UX
- 한국어 UI
- 커밋 Step은 사용자가 “커밋 금지”를 말하지 않은 경우 수행. 사용자 규칙상 명시 금지 시 해당 Step 스킵

## File Structure

```text
apps/mobile/
  app/
    (tabs)/
      _layout.tsx              # FAB 제거, 5탭, SoftTabBar 재구성
      assistant.tsx            # AI로 일정 만들기 + 인터뷰 + 컨펌
      challenge.tsx            # 도전 탭 → 퀘스트 허브
      index.tsx / calendar.tsx / stats.tsx  # (진입점 정리만 필요 시)
    profile.tsx                # 민감정보 토글 + 자주 가는 장소
    add.tsx                    # 주 경로 제거: AI로 유도 안내
    _layout.tsx                # PrivacyProvider 추가
  src/
    domain/
      scheduleDraft.ts         # 파서·인터뷰·초안·테마
      scheduleDraft.test.ts
      schedule.ts              # place/people/notes 필드 확장
      schedule.test.ts         # 확장 필드 테스트
    storage/
      privacyStore.ts
      privacyStore.test.ts
    state/
      PrivacyContext.tsx
```

---

### Task 1: `scheduleDraft` 도메인 (파서 · 인터뷰 · 프라이버시 게이트)

**Files:**
- Create: `apps/mobile/src/domain/scheduleDraft.ts`
- Create: `apps/mobile/src/domain/scheduleDraft.test.ts`

**Interfaces:**
- Consumes: `classifyTheme` / `LifeTheme` from `lifeTheme.ts`
- Produces:
  - `ScheduleDraftSlots`: `{ title: string; dayISO: string; startHM: string | null; endHM: string | null; place: string | null; people: string | null; notes: string | null; theme: LifeTheme }`
  - `InterviewQuestion`: `{ id: 'end' | 'place' | 'people'; prompt: string }`
  - `parseScheduleUtterance(text: string, dayISO: string): ScheduleDraftSlots`
  - `missingInterviewQuestions(slots: ScheduleDraftSlots, opts: { sensitiveEnabled: boolean }): InterviewQuestion[]`
  - `applyInterviewAnswer(slots: ScheduleDraftSlots, questionId: InterviewQuestion['id'], answer: string): ScheduleDraftSlots`
  - `buildConfirmDraft(slots: ScheduleDraftSlots, opts: { sensitiveEnabled: boolean; homeLabel?: string }): { slots: ScheduleDraftSlots; travelHint: string | null }`
  - `slotsToCreateInput(slots: ScheduleDraftSlots): { title; kind: 'event'; category; startsAt; endsAt; place?; people?; notes? }`

- [ ] **Step 1: Write the failing tests**

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyInterviewAnswer,
  buildConfirmDraft,
  missingInterviewQuestions,
  parseScheduleUtterance,
  slotsToCreateInput,
} from './scheduleDraft.ts';

test('parseScheduleUtterance extracts start time and title', () => {
  const slots = parseScheduleUtterance('11시 민수랑 헬스장에서 운동하기', '2026-12-07');
  assert.equal(slots.startHM, '11:00');
  assert.equal(slots.endHM, null);
  assert.match(slots.title, /운동/);
  assert.equal(slots.people, '민수');
  assert.equal(slots.place, '헬스장');
  assert.equal(slots.theme, 'body');
});

test('missingInterviewQuestions asks for end when only start exists', () => {
  const slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  const qs = missingInterviewQuestions(slots, { sensitiveEnabled: false });
  assert.deepEqual(qs.map((q) => q.id), ['end']);
  assert.match(qs[0].prompt, /언제까지/);
});

test('missingInterviewQuestions skips place personalization when sensitive OFF', () => {
  const slots = parseScheduleUtterance('11시부터 12시까지 운동', '2026-12-07');
  const off = missingInterviewQuestions(slots, { sensitiveEnabled: false });
  assert.ok(!off.some((q) => q.id === 'place'));
  const on = missingInterviewQuestions(
    { ...slots, place: null },
    { sensitiveEnabled: true },
  );
  assert.ok(on.some((q) => q.id === 'place'));
});

test('applyInterviewAnswer fills end time', () => {
  const slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  const next = applyInterviewAnswer(slots, 'end', '12시까지');
  assert.equal(next.endHM, '12:00');
});

test('slotsToCreateInput builds ISO range and keeps theme', () => {
  let slots = parseScheduleUtterance('11시 운동', '2026-12-07');
  slots = applyInterviewAnswer(slots, 'end', '12시');
  const input = slotsToCreateInput(slots);
  assert.equal(input.category, 'body');
  assert.ok(input.startsAt.includes('2026-12-07'));
  assert.ok(input.endsAt > input.startsAt);
});

test('buildConfirmDraft travelHint only when sensitive ON and place set', () => {
  const slots = {
    ...parseScheduleUtterance('11시부터 12시 헬스장 운동', '2026-12-07'),
    place: '헬스장',
  };
  const off = buildConfirmDraft(slots, { sensitiveEnabled: false, homeLabel: '집' });
  assert.equal(off.travelHint, null);
  const on = buildConfirmDraft(slots, { sensitiveEnabled: true, homeLabel: '집' });
  assert.ok(on.travelHint && /집/.test(on.travelHint));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/mobile && node --experimental-strip-types --test src/domain/scheduleDraft.test.ts`

Expected: FAIL (module not found or exports missing)

- [ ] **Step 3: Implement `scheduleDraft.ts`**

구현 요지:
- 한국어 `N시` / `N시부터` / `N시까지` / `HH:MM` 파싱 (기존 `assistantIntent.ts`의 시간 파서 패턴 재사용 가능하되, draft 전용으로 이 파일에 두어 순환 의존 금지)
- `민수랑` → people, `에서`/`헬스장` 등 → place (단순 휴리스틱)
- `classifyTheme(title)`로 theme
- end 없으면 기본 end를 채우지 말고 인터뷰
- sensitive OFF면 `place` 질문이 목록에 안 들어감 (이미 파싱된 place 텍스트는 초안에 남겨도 되나, **추가 장소 인터뷰·travelHint는 금지**)
- `slotsToCreateInput`: end 없으면 start+60분 폴백은 **컨펌 직전·인터뷰 완료 후**에만 허용. 인터뷰 단계에서는 end 필수

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/mobile && node --experimental-strip-types --test src/domain/scheduleDraft.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/domain/scheduleDraft.ts apps/mobile/src/domain/scheduleDraft.test.ts
git commit -m "$(cat <<'EOF'
feat: add rule-based schedule draft and interview domain

EOF
)"
```

---

### Task 2: Privacy store (민감정보 · 자주 가는 장소)

**Files:**
- Create: `apps/mobile/src/storage/privacyStore.ts`
- Create: `apps/mobile/src/storage/privacyStore.test.ts`

**Interfaces:**
- Consumes: AsyncStorage (또는 memory repo 패턴 — `scheduleStore.ts`와 동일)
- Produces:
  - `SavedPlaceLabel = 'home' | 'work' | 'church' | 'gym' | 'custom'`
  - `SavedPlace = { id: string; label: SavedPlaceLabel; name: string; address: string }`
  - `PrivacyState = { sensitiveEnabled: boolean; places: SavedPlace[] }`
  - `defaultPrivacyState(): PrivacyState` → `{ sensitiveEnabled: false, places: [] }`
  - `parseStoredPrivacy(raw: string | null): PrivacyState`
  - `PrivacyRepository = { load(): Promise<PrivacyState>; save(state: PrivacyState): Promise<void> }`
  - `createMemoryPrivacyRepository` / `createAsyncPrivacyRepository` (key: `levelup.privacy.v1`)

- [ ] **Step 1: Write the failing tests**

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMemoryPrivacyRepository,
  defaultPrivacyState,
  parseStoredPrivacy,
} from './privacyStore.ts';

test('defaultPrivacyState is sensitive OFF with no places', () => {
  const s = defaultPrivacyState();
  assert.equal(s.sensitiveEnabled, false);
  assert.deepEqual(s.places, []);
});

test('parseStoredPrivacy keeps places when sensitive toggled off', () => {
  const raw = JSON.stringify({
    sensitiveEnabled: false,
    places: [{ id: 'p1', label: 'home', name: '집', address: '서울시 어딘가' }],
  });
  const s = parseStoredPrivacy(raw);
  assert.equal(s.sensitiveEnabled, false);
  assert.equal(s.places[0]?.address, '서울시 어딘가');
});

test('memory repo round-trips', async () => {
  const repo = createMemoryPrivacyRepository();
  await repo.save({
    sensitiveEnabled: true,
    places: [{ id: 'p1', label: 'gym', name: '헬스장', address: '강남' }],
  });
  const loaded = await repo.load();
  assert.equal(loaded.sensitiveEnabled, true);
  assert.equal(loaded.places.length, 1);
});
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `cd apps/mobile && node --experimental-strip-types --test src/storage/privacyStore.test.ts`

- [ ] **Step 3: Implement `privacyStore.ts`** (scheduleStore 패턴 복제)

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/storage/privacyStore.ts apps/mobile/src/storage/privacyStore.test.ts
git commit -m "$(cat <<'EOF'
feat: add privacy settings and saved places storage

EOF
)"
```

---

### Task 3: `PrivacyContext` + root provider

**Files:**
- Create: `apps/mobile/src/state/PrivacyContext.tsx`
- Modify: `apps/mobile/app/_layout.tsx` (ScheduleProvider 등과 함께 `PrivacyProvider` 래핑)

**Interfaces:**
- Consumes: `PrivacyRepository` / `createAsyncPrivacyRepository`
- Produces: `usePrivacy()` → `{ ready, sensitiveEnabled, places, setSensitiveEnabled(enabled: boolean), upsertPlace(place: Omit<SavedPlace,'id'> & { id?: string }), removePlace(id: string) }`
  - `setSensitiveEnabled(false)`는 places를 **지우지 않음**

- [ ] **Step 1: Implement PrivacyContext** (ProgressContext 패턴: load on mount, persist on change)

- [ ] **Step 2: Wrap root layout with PrivacyProvider** inside existing providers (Schedule 밖/안 무관, UI에서만 쓰면 됨)

- [ ] **Step 3: Smoke — TypeScript check**

Run: `cd apps/mobile && npx tsc --noEmit`

Expected: no errors from new context

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/src/state/PrivacyContext.tsx apps/mobile/app/_layout.tsx
git commit -m "$(cat <<'EOF'
feat: wire PrivacyContext for sensitive personalization flag

EOF
)"
```

---

### Task 4: 프로필 — 민감정보 ON/OFF · 자주 가는 장소 UI

**Files:**
- Modify: `apps/mobile/app/profile.tsx`

**Interfaces:**
- Consumes: `usePrivacy()`
- Produces: 사용자 설정 UI (기능만, 새 라우트 불필요)

- [ ] **Step 1: Add SoftCard “민감정보”**
  - 토글: `개인화용 민감정보` / 설명: `주소·이동거리 기반 추천`
  - OFF 안내: `OFF면 장소 개인화 질문과 이동 힌트를 쓰지 않아요. 저장된 주소는 보관됩니다.`

- [ ] **Step 2: When `sensitiveEnabled`, show places list**
  - 라벨 선택(집/회사/교회/헬스장/직접) + name + address TextInput + 저장/삭제
  - OFF일 때는 목록 편집 UI 숨김 (데이터는 유지)

- [ ] **Step 3: Manual check** — 앱에서 프로필 열어 토글·장소 저장 후 재실행해도 유지

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app/profile.tsx
git commit -m "$(cat <<'EOF'
feat: add sensitive info toggle and saved places on profile

EOF
)"
```

---

### Task 5: 하단 탭바 — FAB 제거 · 5탭 · 도전

**Files:**
- Modify: `apps/mobile/app/(tabs)/_layout.tsx`
- Create: `apps/mobile/app/(tabs)/challenge.tsx`

**Interfaces:**
- Consumes: expo-router `Tabs`, 기존 `colors`/`shadows`
- Produces: 탭 순서 `index`, `calendar`, `assistant`, `stats`, `challenge`

- [ ] **Step 1: Create `challenge.tsx`**
  - 제목 `도전`, 짧은 설명, `퀘스트 보기` → `router.push('/quest')`
  - (상세 퀘스트 UI는 기존 스택 재사용)

- [ ] **Step 2: Rewrite SoftTabBar**
  - FAB/`LinearGradient`/`centerGap`/`dockPath` notch 제거
  - 높이·패딩만 있는 둥근 흰 바, 5등분 탭
  - `TAB_META`에 `challenge: { label: '도전', icon: … }` 추가
  - `assistant` 라벨을 `AI`로 변경
  - `Tabs.Screen name="challenge"` 등록

- [ ] **Step 3: Manual check** — 5탭 전환, `+` 버튼 없음, 도전→퀘스트

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app/\(tabs\)/_layout.tsx apps/mobile/app/\(tabs\)/challenge.tsx
git commit -m "$(cat <<'EOF'
feat: replace FAB tab bar with five-tab AI and challenge layout

EOF
)"
```

---

### Task 6: Schedule 모델에 place / people / notes

**Files:**
- Modify: `apps/mobile/src/domain/schedule.ts`
- Modify: `apps/mobile/src/domain/schedule.test.ts`
- Modify: `apps/mobile/src/storage/scheduleStore.ts` (normalize 시 optional 필드 보존)

**Interfaces:**
- Extends `ScheduleItem` & `CreateScheduleInput` with optional `place?: string; people?: string; notes?: string`
- `createScheduleItem` copies them when present

- [ ] **Step 1: Failing test — createScheduleItem keeps place/people/notes**

```typescript
test('createScheduleItem keeps place people notes', () => {
  const item = createScheduleItem({
    title: '운동',
    kind: 'event',
    category: 'body',
    startsAt: '2026-12-07T11:00:00.000+09:00',
    endsAt: '2026-12-07T12:00:00.000+09:00',
    place: '헬스장',
    people: '민수',
    notes: '',
  });
  assert.equal(item.place, '헬스장');
  assert.equal(item.people, '민수');
});
```

(기존 테스트 파일에 추가. timezone 문자열은 프로젝트 기존 테스트와 동일한 로컬 ISO 형식을 쓸 것.)

- [ ] **Step 2: Run fail → implement → pass**

Run: `cd apps/mobile && node --experimental-strip-types --test src/domain/schedule.test.ts`

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/src/domain/schedule.ts apps/mobile/src/domain/schedule.test.ts apps/mobile/src/storage/scheduleStore.ts
git commit -m "$(cat <<'EOF'
feat: extend schedule items with place, people, and notes

EOF
)"
```

---

### Task 7: Assistant — AI로 일정 만들기 (인터뷰 → 컨펌 → 저장)

**Files:**
- Modify: `apps/mobile/app/(tabs)/assistant.tsx`

**Interfaces:**
- Consumes: `parseScheduleUtterance`, `missingInterviewQuestions`, `applyInterviewAnswer`, `buildConfirmDraft`, `slotsToCreateInput`, `usePrivacy()`, `useSchedule().add`
- Session state machine:
  1. `idle` — 안내 + 입력
  2. `interview` — 현재 `InterviewQuestion` 표시, 답변 적용 후 다음 질문 또는 confirm
  3. `confirm` — 초안 카드(제목/시간/장소/사람/기타/테마 칩/travelHint) + 수정/확정
  4. 확정 시 `add({...slotsToCreateInput, place, people, notes})` 후 idle

- [ ] **Step 1: Replace welcome copy** to `AI로 일정 만들기` and explain interview + confirm

- [ ] **Step 2: On send**
  - 기존 조회 인텐트(`today`/`week`/…)는 유지해도 됨: `parseAssistantIntent`가 add가 아니면 기존 reply
  - **일정 생성 경로:** 시간이 있거나 “운동/약속/미팅” 등 일정성 문장이면 draft 세션 우선
  - `missingInterviewQuestions(..., { sensitiveEnabled })` 루프
  - people 질문은 선택: place/end보다 우선순위 낮음 — end·(ON일 때 place)만 필수로 두고 people는 파싱됐을 때만 표시

- [ ] **Step 3: Confirm UI**
  - 테마 칩 5개 (`LIFE_THEMES`), 탭하면 slots.theme 변경
  - `travelHint`는 sensitive ON일 때만
  - 확정 전까지 `add` 호출 금지

- [ ] **Step 4: Manual check**
  - `11시 운동` → 종료 시각 질문 → 답변 → 컨펌 → 홈에 표시
  - sensitive OFF에서 장소 개인화 질문 없음
  - sensitive ON + 집 등록 후 place 있는 초안에 이동 힌트

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/app/\(tabs\)/assistant.tsx
git commit -m "$(cat <<'EOF'
feat: AI schedule create flow with interview and confirm

EOF
)"
```

---

### Task 8: 수동 `add` 주 경로 제거 · 진입점 정리

**Files:**
- Modify: `apps/mobile/app/add.tsx`
- Modify: `apps/mobile/app/_layout.tsx` (add 스크린 유지하되 모달 안내용으로)
- Grep 후 Modify: `+`/`/add` 남은 진입점 (탭바는 Task 5에서 제거됨)

**Interfaces:**
- `add.tsx`는 폼 대신: `일정은 AI 탭에서 만들어요` + `AI로 이동` 버튼(`router.replace('/(tabs)/assistant')`)
- 스택에 `add` 라우트는 깨진 딥링크 방지용으로 남겨도 됨

- [ ] **Step 1: Replace add screen body with redirect CTA**

- [ ] **Step 2: Grep for `/add` and FAB leftovers; remove or retarget**

Run: `rg -n "/add|일정 추가|FAB_SIZE" apps/mobile --glob '!node_modules'`

Expected: no tab FAB; add only as CTA→AI

- [ ] **Step 3: Run full mobile tests**

Run: `cd apps/mobile && npm test`

Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app/add.tsx apps/mobile/app/_layout.tsx
git commit -m "$(cat <<'EOF'
refactor: retire manual add form as primary schedule entry

EOF
)"
```

---

## Spec coverage checklist

| Spec 요구 | Task |
|---|---|
| 탭 홈·캘린더·AI·통계·도전, FAB 없음 | 5 |
| AI로 일정 만들기 카피 | 7 |
| 부족 정보 인터뷰 (종료·장소) | 1, 7 |
| 컨펌 후 저장, 테마 수정 | 1, 6, 7 |
| 민감정보 ON/OFF 설정 | 2, 3, 4 |
| OFF 시 장소 개인화 안 물음 | 1, 7 |
| OFF 시 주소 보관 | 2, 4 |
| 자주 가는 장소 | 2, 4 |
| 이동 힌트 ON만 | 1, 7 |
| LLM 미연결 | 전 태스크 |
| 수동 추가 주 경로 제거 | 8 |
| 도전 탭 | 5 |

## Placeholder / consistency self-check

- 타입명 `ScheduleDraftSlots` / `InterviewQuestion` / `PrivacyState`를 Task 1–7에서 동일하게 사용
- `sensitiveEnabled` 기본 `false`
- people 인터뷰는 필수가 아님을 Task 7에 명시
- 실제 지도 API·LLM 호출 없음
