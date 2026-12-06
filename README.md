# LevelUp

플래너 나키우기 앱 (Expo 모바일 + Node API).

## Phase 14 (현재)

- Google 가져오기 테마를 **몸/머리/마음/사이/생활**로 분류
- Stats **테스트 푸시** (`POST /v1/push/notify`)
- Google 내보내기 전 재연동 안내 카피

### 실행 / 테스트

```bash
cd apps/mobile && npm test
cd apps/api && npm test
cd apps/api && npx prisma migrate deploy
```
