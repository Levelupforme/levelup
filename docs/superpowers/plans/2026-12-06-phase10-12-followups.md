# LevelUp Phase 10–12 Implementation Plan

**Goal:** Calendar export, remote push token registration, native widget snapshot bridge.

## Phase 10 — Google Calendar write
- Scope `calendar.events`, `POST /v1/calendar/google/export`, Stats 내보내기

## Phase 11 — Remote push
- `User.pushTokensJson`, `POST /v1/push/register`, boot-time Expo token register
- Actual Expo Push send helper left for when credentials exist

## Phase 12 — Native home widget bridge
- Persist `widgetSnapshot` to AsyncStorage key `levelup.widget.snapshot.v1`
- Native App/Android widget extension still needs a custom build; in-app WidgetCard remains
