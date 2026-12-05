import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { NotificationBootstrap } from '@/src/state/NotificationBootstrap';
import { ProgressProvider } from '@/src/state/ProgressContext';
import { ReviewProvider } from '@/src/state/ReviewContext';
import { ScheduleProvider } from '@/src/state/ScheduleContext';
import { SyncBootstrap } from '@/src/state/SyncBootstrap';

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
    <ScheduleProvider>
      <ProgressProvider>
        <ReviewProvider>
          <SyncBootstrap />
          <NotificationBootstrap />
          <ThemeProvider value={DefaultTheme}>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="add" options={{ presentation: 'modal', title: '일정 추가' }} />
              <Stack.Screen name="review" options={{ presentation: 'modal', title: '오늘 회고' }} />
              <Stack.Screen name="diary" options={{ presentation: 'modal', title: '성장 일기' }} />
            </Stack>
          </ThemeProvider>
        </ReviewProvider>
      </ProgressProvider>
    </ScheduleProvider>
  );
}
