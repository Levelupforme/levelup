# LevelUp Phase 8 — Life Themes / Time Stats Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 일정을 **몸·머리·마음·사이·생활** 5테마로 자동 분류하고, 일/주/월 소요 시간을 집계해 통계·Assistant가 설명한다.

**Architecture:** `LifeTheme`이 `ScheduleCategory`를 대체. 제목 키워드 규칙으로 `classifyTheme(title)` 자동 판정(추가 시 기본값, 사용자가 덮어쓰기 가능). `themeTime.ts`가 duration·집계. Stats에 주/월 바, Assistant에 `theme_week` / `theme_month` 인텐트.

**Tech Stack:** 기존 Expo 도메인 + Soft UI. LLM 없이 규칙 엔진.

## Locked Decisions

| Topic | Choice |
|---|---|
| Themes | `body` 몸 / `mind` 머리 / `spirit` 마음 / `bond` 사이 / `life` 생활 |
| Legacy | `personal`→`life`, `work`→`mind` on parse |
| Duration | `max(0, endsAt - startsAt)` minutes; skip `skipped` |
| Auto | classify on create from title; add screen shows suggestion |
| Stats | week (Mon–Sun) + month calendar-month bars + top theme sentence |
| Assistant | “이번 주 테마”, “이번 달 시간” → explanation |

## Tasks

0. Plan commit  
1. theme + themeTime domain (TDD)  
2. schedule category migration + UI chips/add  
3. Stats week/month theme panel  
4. Assistant intents/replies  
5. README + merge  
