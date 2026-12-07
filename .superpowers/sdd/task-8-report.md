# Task 8 report

**Status:** done

**Commit:** `d83b654` — `refactor: retire manual add form as primary schedule entry`

**Summary:**
- Replaced `apps/mobile/app/add.tsx` form with CTA copy `일정은 AI 탭에서 만들어요` and `AI로 이동` (`router.replace('/(tabs)/assistant')`).
- Kept `/add` stack route for deep links; modal title is `AI로 일정 만들기`.
- Grep `"/add|일정 추가|FAB_SIZE"` in `apps/mobile`: no FAB, no `일정 추가`; leftover `/add` is the root-layout reload comment only. Tabs had no FAB (Task 5).

**Tests:** `cd apps/mobile && npm test` — **143 pass / 0 fail**.

**Concerns:**
- `/add` is still a modal hop before AI; deep-link users tap once more.
- Week/month plan screens still create schedules without AI (out of this task’s files).
- UI not exercised on device/web; CTA path is static.

## Review Fix: Important — empty-state copy (no FAB)

Retargeted leftover empty-state copy that still pointed at the removed `+` FAB.

- `apps/mobile/app/(tabs)/index.tsx`: `가운데 + 버튼으로 첫 일정을 만들 수 있어요.` → `AI 탭에서 첫 일정을 만들 수 있어요.`
- `apps/mobile/src/components/Timeline.tsx`: `+ 버튼으로 새 일정을 추가해 보세요.` → `AI 탭에서 새 일정을 만들어 보세요.`

### Test evidence

```
rg '가운데 \+|버튼으로' apps/mobile --glob '*.{tsx,ts}'
# no matches
```

`cd apps/mobile && npm test` — skipped (copy-only; 143 passing from original Task 8).
