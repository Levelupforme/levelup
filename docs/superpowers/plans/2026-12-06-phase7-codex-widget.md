# LevelUp Phase 7 — Codex / Widget / Profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MVP에 남아 있던 **도감·홈 위젯·기본 프로필**을 닫아 스펙 §9 나키우기 항목을 완성한다.

**Architecture:** 순수 `codex.ts` / `widgetSnapshot.ts` 도메인 + Soft UI 화면. 네이티브 홈 스크린 위젯 SDK는 후속; Phase 7은 **스냅샷 순수함수 + 홈 내 위젯 카드**로 동일 데이터를 노출한다. 프로필 `displayName`은 `ProgressProfile`에 저장·sync.

**Tech Stack:** 기존 Expo / AsyncStorage / Progress sync. 추가 네이티브 모듈 없음.

## Global Constraints

- Spec §5.4 도감·위젯·스킨, §9 MVP
- Soft UI / notched dock 유지
- Phase 7 비포함: 실기기 App/Android 홈 위젯 바이너리, 인증샷→영상, 원격 푸시, 풀 LLM Agent
- Worktree: `.worktrees/phase7-codex-widget` / `phase7-codex-widget`

## Locked Decisions

| Topic | Choice |
|---|---|
| Codex entries | skins (locked by level), stickers (owned), streak records, diary archive links |
| Widget | `buildWidgetSnapshot({ condition, remaining, level, displayName })` + Home `WidgetCard` |
| Profile | `displayName` string on progress; home greeting uses it; edit on `/profile` |
| Checklist | Mark completed MVP rows in design spec |

## Tasks

### Task 0: Plan commit
### Task 1: codex + widgetSnapshot domain (TDD)
### Task 2: displayName on progress store + profile screen
### Task 3: `/codex` UI + Stats entry; Home WidgetCard
### Task 4: Spec checklist + README; tests; merge
