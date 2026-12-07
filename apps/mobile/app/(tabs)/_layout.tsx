import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, SparkleIcon, type AppIconName } from '@/src/components/AppIcon';
import { colors, gradients, shadows } from '@/src/theme/tokens';

type SoftTabRoute = {
  key: string;
  name: string;
};

type SoftTabBarProps = {
  state: {
    index: number;
    routes: SoftTabRoute[];
  };
  navigateToTab: (routeKey: string) => void;
};

const CENTER_ROUTE = 'assistant';

const TAB_META: Record<string, { label: string; icon?: AppIconName }> = {
  index: { label: '홈', icon: 'home' },
  calendar: { label: '캘린더', icon: 'calendar' },
  assistant: { label: 'AI' },
  stats: { label: '통계', icon: 'stats' },
  challenge: { label: '도전', icon: 'flag' },
};

const BAR_TOP_RADIUS = 30;
const ROW_HEIGHT = 56;
const FAB_SIZE = 60;

function SoftTabBar({ state, navigateToTab }: SoftTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12);

  const renderTab = (route: SoftTabRoute, index: number) => {
    const focused = state.index === index;
    const meta = TAB_META[route.name];
    if (!meta) return null;
    const color = focused ? colors.accentBlue : colors.tabInactive;
    const onPress = () => {
      if (!focused) navigateToTab(route.key);
    };

    if (route.name === CENTER_ROUTE) {
      return (
        <Pressable
          key={route.key}
          accessibilityRole="button"
          accessibilityState={focused ? { selected: true } : {}}
          accessibilityLabel={meta.label}
          onPress={onPress}
          style={styles.centerItem}
        >
          <View style={[styles.fabRing, focused && styles.fabRingOn]}>
            <LinearGradient
              colors={[...gradients.fab]}
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.fab}
            >
              <SparkleIcon color="#FFFFFF" />
            </LinearGradient>
          </View>
          <Text style={[styles.tabLabel, { color }, focused && styles.tabLabelOn]}>{meta.label}</Text>
        </Pressable>
      );
    }

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        accessibilityLabel={meta.label}
        onPress={onPress}
        style={styles.tabItem}
      >
        {meta.icon ? <AppIcon color={color} filled={focused} name={meta.icon} /> : null}
        <Text style={[styles.tabLabel, { color }, focused && styles.tabLabelOn]}>{meta.label}</Text>
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={styles.tabBarWrap}>
      <View style={[styles.tabBarShell, { paddingBottom: bottomPad }]}>
        <View style={styles.tabRow}>{state.routes.map((route, i) => renderTab(route, i))}</View>
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => (
        <SoftTabBar state={props.state} navigateToTab={props.navigateToTab} />
      )}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈' }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더' }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI' }} />
      <Tabs.Screen name="stats" options={{ title: '통계' }} />
      <Tabs.Screen name="challenge" options={{ title: '도전' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarWrap: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  tabBarShell: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: BAR_TOP_RADIUS,
    borderTopRightRadius: BAR_TOP_RADIUS,
    paddingHorizontal: 8,
    paddingTop: 10,
    shadowColor: '#5A69AA',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 12,
  },
  tabRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    height: ROW_HEIGHT,
  },
  tabItem: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
    height: ROW_HEIGHT,
    justifyContent: 'center',
  },
  centerItem: {
    alignItems: 'center',
    flex: 1,
    height: ROW_HEIGHT,
    justifyContent: 'flex-end',
    paddingBottom: 7,
  },
  fabRing: {
    borderRadius: (FAB_SIZE + 10) / 2,
    padding: 5,
    position: 'absolute',
    top: -45,
  },
  fabRingOn: {
    backgroundColor: 'rgba(107, 140, 255, 0.18)',
  },
  fab: {
    alignItems: 'center',
    borderRadius: FAB_SIZE / 2,
    height: FAB_SIZE,
    justifyContent: 'center',
    width: FAB_SIZE,
    ...shadows.plus,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 14,
  },
  tabLabelOn: {
    fontWeight: '600',
  },
});
