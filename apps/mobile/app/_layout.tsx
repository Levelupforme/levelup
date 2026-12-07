import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { FriendProvider } from '@/src/state/FriendContext';
import { NotificationBootstrap } from '@/src/state/NotificationBootstrap';
import { PrivacyProvider } from '@/src/state/PrivacyContext';
import { ProgressProvider } from '@/src/state/ProgressContext';
import { QuestProvider } from '@/src/state/QuestContext';
import { ReviewProvider } from '@/src/state/ReviewContext';
import { ScheduleProvider } from '@/src/state/ScheduleContext';
import { SyncBootstrap } from '@/src/state/SyncBootstrap';
import { TodoProvider } from '@/src/state/TodoContext';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/add` keeps the tab stack anchored.
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  return (
    <PrivacyProvider>
      <ScheduleProvider>
        <TodoProvider>
          <ProgressProvider>
            <ReviewProvider>
              <QuestProvider>
                <FriendProvider>
                  <SyncBootstrap />
                  <NotificationBootstrap />
                  <ThemeProvider value={DefaultTheme}>
                    <Stack>
                      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                      <Stack.Screen name="add" options={{ presentation: 'modal', title: 'AI로 일정 만들기' }} />
                      <Stack.Screen name="review" options={{ presentation: 'modal', title: '오늘 회고' }} />
                      <Stack.Screen name="diary" options={{ presentation: 'modal', title: '성장 일기' }} />
                      <Stack.Screen name="quest/index" options={{ title: '퀘스트' }} />
                      <Stack.Screen name="quest/new" options={{ presentation: 'modal', title: '퀘스트 개설' }} />
                      <Stack.Screen name="quest/[id]" options={{ title: '퀘스트' }} />
                      <Stack.Screen name="friends/index" options={{ title: '친구' }} />
                      <Stack.Screen name="friends/[code]" options={{ title: '친구 프로필' }} />
                      <Stack.Screen name="codex" options={{ title: '도감' }} />
                      <Stack.Screen name="profile" options={{ presentation: 'modal', title: '프로필' }} />
                      <Stack.Screen name="schedule/[id]" options={{ presentation: 'modal', title: '일정 수정' }} />
                      <Stack.Screen name="plan/week" options={{ presentation: 'modal', title: '주간 계획' }} />
                      <Stack.Screen name="plan/month" options={{ presentation: 'modal', title: '월·연 계획' }} />
                    </Stack>
                  </ThemeProvider>
                </FriendProvider>
              </QuestProvider>
            </ReviewProvider>
          </ProgressProvider>
        </TodoProvider>
      </ScheduleProvider>
    </PrivacyProvider>
  );
}
