# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 13 (현재)

후속 하드닝:

- Google 내보내기 **멱등** (`googleEventId` 스탬프, 재내보내기 스킵)
- 원격 푸시 **실발송** (`POST /v1/push/notify` → Expo Push API)
- Assistant **주간/월·연 계획** 인텐트 + 화면 이동 버튼

### 실행 / 테스트

```bash
cd apps/mobile && npm install && npm start
cd apps/mobile && npm test
cd apps/api && npm test
cd apps/api && npx prisma migrate deploy
```

선택 env: `EXPO_ACCESS_TOKEN` (Expo Push 인증), Google OAuth (`calendar.events` 재동의).
