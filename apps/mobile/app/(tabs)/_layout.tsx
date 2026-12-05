import { Tabs, usePathname, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { ColorValue, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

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

const FAB_SIZE = 70;
const FAB_BORDER = 5;
const NOTCH_R = 42;
const BAR_SIDE_INSET = 12;
const BAR_TOP_RADIUS = 28;

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function TabIcon({ color, name }: { color: ColorValue; name: SymbolName }) {
  return <SymbolView name={name} tintColor={color} size={24} />;
}

function dockPath(width: number, height: number): string {
  const mid = width / 2;
  const r = BAR_TOP_RADIUS;
  const n = NOTCH_R;
  // Circular scoop from the top edge so the FAB sits in a U-notch.
  return [
    `M 0 ${r}`,
    `Q 0 0 ${r} 0`,
    `H ${mid - n}`,
    `A ${n} ${n} 0 0 1 ${mid + n} 0`,
    `H ${width - r}`,
    `Q ${width} 0 ${width} ${r}`,
    `V ${height}`,
    `H 0`,
    'Z',
  ].join(' ');
}

function SoftTabBar({ state, navigateToTab }: SoftTabBarProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { dayISO } = useSchedule();
  const addDay = pathname.includes('calendar') ? dayISO : localDayISO();
  const bottomPad = Math.max(insets.bottom, 10);
  const contentHeight = 58;
  const barHeight = contentHeight + bottomPad + NOTCH_R * 0.55 + 10;
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);
  const [barWidth, setBarWidth] = useState(0);

  const onBarLayout = (e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next > 0 && next !== barWidth) setBarWidth(next);
  };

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
      <View
        onLayout={onBarLayout}
        pointerEvents="box-none"
        style={[styles.tabBarShell, { height: barHeight, marginBottom: 0, paddingBottom: bottomPad }]}
      >
        {barWidth > 0 ? (
          <Svg
            width={barWidth}
            height={barHeight}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Path d={dockPath(barWidth, barHeight)} fill="#FFFFFF" />
          </Svg>
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.tabBarFallback]} />
        )}

        <View style={[styles.tabRow, { paddingTop: NOTCH_R * 0.55 + 8 }]}>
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
            bottom: bottomPad + 28,
            opacity: pressed ? 0.9 : 1,
            transform: [{ translateX: -(FAB_SIZE / 2) }, { scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        <LinearGradient
          colors={['#8EA4FF', colors.accentBlue]}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={styles.addButtonFill}
        >
          <Text style={styles.addButtonText}>+</Text>
        </LinearGradient>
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
    paddingHorizontal: BAR_SIDE_INSET,
  },
  tabBarShell: {
    overflow: 'visible',
    ...shadows.soft,
  },
  tabBarFallback: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: BAR_TOP_RADIUS,
    borderTopRightRadius: BAR_TOP_RADIUS,
  },
  tabRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    zIndex: 1,
  },
  tabItem: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
    justifyContent: 'center',
    minHeight: 48,
  },
  centerGap: {
    width: FAB_SIZE + 10,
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
  addButton: {
    borderColor: '#FFFFFF',
    borderRadius: radii.pill,
    borderWidth: FAB_BORDER,
    height: FAB_SIZE,
    left: '50%',
    overflow: 'hidden',
    position: 'absolute',
    width: FAB_SIZE,
    zIndex: 100,
    ...shadows.plus,
  },
  addButtonFill: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  addButtonText: {
    color: colors.card,
    fontSize: 36,
    fontWeight: '500',
    lineHeight: 40,
    marginTop: -2,
  },
});
