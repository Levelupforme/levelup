# LevelUp Phase 9–12 Follow-ups Design

**날짜:** 2026-12-06  
**상태:** Approved by user (연속 구현)

## 순서

| Phase | 내용 |
|---|---|
| 9 | 계획 세션 (주간 Lv3 / 월·연 Lv5) |
| 10 | Google Calendar 쓰기(내보내기) |
| 11 | 원격 푸시 (Expo Push + 토큰 등록) |
| 12 | 네이티브 홈 위젯 (스냅샷 브리지) |

## Phase 9 — 계획 세션 (Approach B)

- 독립 화면 `/plan/week`, `/plan/month` (모달).
- 해금: `weekly_plan` (Lv3), `month_year_plan` (Lv5). 미해금 시 잠금 안내.
- 주간: **다음 주(월–일)** 에 드래프트 여러 개 → 확인 시 Schedule 생성.
- 월·연: 같은 화면에서 월 구간 드래프트 + 연간 목표(날짜 지정 일정).
- Stats: 해금 시 CTA. 일요일 주간 점검 카드에 “다음 주 계획하기” 링크.
- 세션 완료 기록은 Schedule 생성만으로 충분 (별도 XP 없음; 주간 점검 XP와 분리).

## Phase 10 — Calendar write

- OAuth scope를 `calendar.events`로 상향 (재동의 필요).
- `POST /v1/calendar/google/export` — 로컬 non-google 일정을 events.insert.
- 모바일 Stats에 “내보내기” 버튼.

## Phase 11 — Remote push

- Expo Notifications push 토큰 등록 `POST /v1/push/register`.
- API에 device token 저장. 실발송은 Expo Push API 헬퍼 + 로컬 리마인더와 병행.
- 자격증명 없으면 501 / no-op.

## Phase 12 — Native home widget

- `widgetSnapshot`을 네이티브 모듈/공유 스토리지로 브리지하는 스켈레톤.
- Expo config plugin 자리 + in-app 위젯 카드는 기존 유지.
- 실기기 App/Android 바이너리 빌드는 문서화; 시뮬레이터 검증 한계 명시.

## Out

- 풀 LLM Agent, 인증샷 영상, 현금 스테이크.
