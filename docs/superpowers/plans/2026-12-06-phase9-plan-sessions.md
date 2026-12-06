# LevelUp Phase 9 — Plan Sessions Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox syntax.

**Goal:** Lv3 주간 / Lv5 월·연 계획 세션 화면으로 다음 기간 일정을 일괄 추가한다.

**Architecture:** 순수 `planSession.ts` + Soft UI 모달 `/plan/week`, `/plan/month`. ScheduleContext `addMany`. Stats CTA + 주간 점검 링크. 해금은 기존 `UNLOCK_TABLE`.

**Tech Stack:** Expo Router, TypeScript domain tests (`node --test`).

## Global Constraints

- Soft UI tokens only; Korean copy.
- No XP for plan session itself.
- Unlock gates: `weekly_plan` / `month_year_plan`.

## Tasks

- [ ] Domain `planSession.ts` + tests (ranges, unlock, draft→CreateScheduleInput)
- [ ] ScheduleContext `addMany`
- [ ] Screens `plan/week.tsx`, `plan/month.tsx` + Stack routes
- [ ] Stats CTAs + weekly check link
- [ ] README Phase 9 + tests pass + merge
