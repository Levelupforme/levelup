import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ColorValue, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, shadows } from '@/src/theme/tokens';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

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

const TAB_META: Record<
  string,
  { label: string; icon: SymbolName; iconActive?: SymbolName }
> = {
  index: {
    label: '홈',
    icon: { ios: 'house', android: 'home', web: 'home' },
    iconActive: { ios: 'house.fill', android: 'home', web: 'home' },
  },
  calendar: {
    label: '캘린더',
    icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  },
  assistant: {
    label: 'AI',
    icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  },
  stats: {
    label: '통계',
    icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
    iconActive: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  },
  challenge: {
    label: '도전',
    icon: { ios: 'flag', android: 'flag', web: 'flag' },
    iconActive: { ios: 'flag.fill', android: 'flag', web: 'flag' },
  },
};

const BAR_SIDE_INSET = 12;
const BAR_TOP_RADIUS = 28;

function TabIcon({ color, name }: { color: ColorValue; name: SymbolName }) {
  return <SymbolView name={name} tintColor={color} size={24} />;
}

function SoftTabBar({ state, navigateToTab }: SoftTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);
  const contentHeight = 58;
  const barHeight = contentHeight + bottomPad;

  const renderTab = (route: SoftTabRoute) => {
    const index = state.routes.findIndex((r) => r.key === route.key);
    const focused = state.index === index;
    const meta = TAB_META[route.name];
    if (!meta) return null;
    const color = focused ? colors.accentBlue : colors.tabInactive;
    const icon = focused && meta.iconActive ? meta.iconActive : meta.icon;

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        accessibilityLabel={meta.label}
        onPress={() => {
          if (!focused) navigateToTab(route.key);
        }}
        style={styles.tabItem}
      >
        <TabIcon color={color} name={icon} />
        <Text style={[styles.tabLabel, { color }]}>{meta.label}</Text>
        <View style={[styles.activeDot, focused ? styles.activeDotOn : styles.activeDotOff]} />
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={styles.tabBarWrap}>
      <View style={[styles.tabBarShell, { height: barHeight, paddingBottom: bottomPad }]}>
        <View style={styles.tabRow}>{state.routes.map((route) => renderTab(route))}</View>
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
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: BAR_SIDE_INSET,
  },
  tabBarShell: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: BAR_TOP_RADIUS,
    borderTopRightRadius: BAR_TOP_RADIUS,
    overflow: 'hidden',
    ...shadows.soft,
  },
  tabRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  tabItem: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
    justifyContent: 'center',
    minHeight: 48,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  activeDot: {
    borderRadius: 3,
    height: 4,
    marginTop: 2,
    width: 4,
  },
  activeDotOn: {
    backgroundColor: colors.accentBlue,
  },
  activeDotOff: {
    backgroundColor: 'transparent',
  },
});
