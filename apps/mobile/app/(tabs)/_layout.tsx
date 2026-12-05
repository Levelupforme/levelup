import { Tabs, usePathname, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ColorValue, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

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
    label: '어시스턴트',
    icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  },
  stats: {
    label: '통계',
    icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
    iconActive: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  },
};

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function TabIcon({ color, name }: { color: ColorValue; name: SymbolName }) {
  return <SymbolView name={name} tintColor={color} size={24} />;
}

function SoftTabBar({ state, navigateToTab }: SoftTabBarProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { dayISO } = useSchedule();
  const addDay = pathname.includes('calendar') ? dayISO : localDayISO();
  const bottomPad = Math.max(insets.bottom, 12);
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);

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
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={styles.tabBarWrap}>
      <View style={[styles.tabBar, { paddingBottom: bottomPad }]}>
        <View style={styles.tabRow}>
          {leftRoutes.map((route) => renderTab(route))}
          <View style={styles.centerGap} />
          {rightRoutes.map((route) => renderTab(route))}
        </View>
      </View>

      <Pressable
        accessibilityLabel="일정 추가"
        accessibilityRole="button"
        onPress={() => router.push(`/add?day=${addDay}`)}
        style={({ pressed }) => [
          styles.addButton,
          {
            bottom: bottomPad + 22,
            opacity: pressed ? 0.88 : 1,
            transform: [{ translateX: -36 }, { scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        <Text style={styles.addButtonText}>+</Text>
      </Pressable>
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
      <Tabs.Screen name="assistant" options={{ title: '어시스턴트' }} />
      <Tabs.Screen name="stats" options={{ title: '통계' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    ...shadows.soft,
  },
  tabRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  tabItem: {
    alignItems: 'center',
    flex: 1,
    gap: 3,
    justifyContent: 'center',
    minHeight: 48,
  },
  centerGap: {
    width: 78,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderColor: '#FFFFFF',
    borderRadius: radii.plus,
    borderWidth: 6,
    height: 72,
    justifyContent: 'center',
    left: '50%',
    position: 'absolute',
    width: 72,
    zIndex: 100,
    ...shadows.plus,
  },
  addButtonText: {
    color: colors.card,
    fontSize: 40,
    fontWeight: '500',
    lineHeight: 42,
    marginTop: -2,
  },
});
