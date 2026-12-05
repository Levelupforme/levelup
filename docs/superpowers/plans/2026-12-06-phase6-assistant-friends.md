# LevelUp Phase 6 — Assistant / Friends Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 가벼운 대화형 Assistant(조회·요약·빈 시간 제안 → 확인 후 일정 반영)과 친구 프로필 열람·초대 코드를 붙여 MVP 체크리스트를 닫는다.

**Architecture:** Assistant는 **규칙 엔진 우선** (`assistant/intent.ts` + `assistant/reply.ts`). 선택적 LLM은 `OPENAI_API_KEY`/`ASSISTANT_LLM_URL`이 있을 때만 API 경유; 없으면 로컬 규칙만. 일정 변경은 제안 카드 → 사용자 확인 → `ScheduleContext.add`. 친구는 초대 코드(짧은 토큰)로 로컬 목록 + API `GET/PUT /v1/friends` JSON + `GET /v1/public/:code` 공개 프로필(스킨·스티커·레벨).

**Tech Stack:** 기존 Expo / Hono / Prisma / Zod / `node --test`. Soft UI 유지.

## Global Constraints

- Spec §7 Assistant, §5.3 Lv9 친구 초대, §9 MVP 체크리스트
- 승인 없는 자동 대량 재배치 금지. 외부 연락대행 금지
- Phase 6 비포함: 풀 Agent, 위젯 네이티브, APNs/FCM, 인증샷→영상
- Worktree: `.worktrees/phase6-assistant-friends` / branch `phase6-assistant-friends`

## Locked Decisions

| Topic | Choice |
|---|---|
| Intent | `today`, `week`, `review_summary`, `suggest_slot`, `add_event`, `help`, `unknown` |
| Slot suggest | 오늘 18–21시 중 비어 있는 60분 블록 최대 3개 |
| Add event | 제안 확인 시에만 `ScheduleContext.add` |
| LLM | Optional; missing env → rules only (never block UI) |
| Friend code | 8자 base32-ish from userId hash; shareable |
| Public profile | `{ displayName, level, stickers, skinId, code }` |
| Invite unlock | UI gated by `friend_invite` (Lv9); demoBoost can reach Lv9 for try |

## File Structure

```text
apps/mobile/src/domain/
  assistantIntent.ts + .test.ts
  assistantReply.ts + .test.ts
  friendCode.ts + .test.ts
apps/mobile/src/storage/
  friendStore.ts + .test.ts
apps/mobile/src/state/
  FriendContext.tsx
apps/mobile/app/(tabs)/assistant.tsx   # live chat
apps/mobile/app/friends/index.tsx
apps/mobile/app/friends/[code].tsx
apps/api/src/routes/
  friends.ts + .test.ts
  publicProfile.ts
apps/api/prisma/schema.prisma          # friendsJson, publicProfileJson
```

---

### Task 0: Plan commit

- [ ] Commit this plan

### Task 1: Assistant intent + reply (pure)

- [ ] Parse Korean/English phrases for intents
- [ ] Build replies from schedule/review snapshots
- [ ] Tests green → commit

### Task 2: Assistant UI wiring

- [ ] Replace placeholder with real thread + composer
- [ ] Confirm card for `add_event` proposals
- [ ] Commit

### Task 3: Friend code + store + context

- [ ] Code derive/parse, local friend list
- [ ] Commit

### Task 4: API friends + public profile

- [ ] Schema fields + routes + auth tests
- [ ] Commit

### Task 5: Friends UI + Stats entry + README

- [ ] List / add by code / public view
- [ ] README Phase 6
- [ ] Full tests green → commit
