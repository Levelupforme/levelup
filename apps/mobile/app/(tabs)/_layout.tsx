import { Link, Tabs, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ColorValue, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSchedule } from '@/src/state/ScheduleContext';
import { colors, radii, shadows } from '@/src/theme/tokens';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

function TabIcon({ color, name }: { color: ColorValue; name: SymbolName }) {
  return <SymbolView name={name} tintColor={color} size={24} />;
}

function localDayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { dayISO } = useSchedule();
  const addDay = pathname.includes('calendar') ? dayISO : localDayISO();

  return (
    <View style={styles.shell}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accentBlue,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarLabelStyle: styles.tabLabel,
          tabBarStyle: [styles.tabBar, { height: 68 + insets.bottom, paddingBottom: 8 + insets.bottom }],
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: '홈',
            tabBarIcon: ({ color }) => (
              <TabIcon color={color} name={{ ios: 'house.fill', android: 'home', web: 'home' }} />
            ),
          }}
        />
        <Tabs.Screen
          name="calendar"
          options={{
            title: '캘린더',
            tabBarIcon: ({ color }) => (
              <TabIcon color={color} name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} />
            ),
          }}
        />
        <Tabs.Screen
          name="assistant"
          options={{
            title: '어시스턴트',
            tabBarIcon: ({ color }) => (
              <TabIcon color={color} name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} />
            ),
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: '통계',
            tabBarIcon: ({ color }) => (
              <TabIcon color={color} name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }} />
            ),
          }}
        />
      </Tabs>

      <Link href={`/add?day=${addDay}`} asChild>
        <Pressable
          accessibilityLabel="일정 추가"
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.addButton,
            { bottom: 34 + insets.bottom, opacity: pressed ? 0.82 : 1 },
          ]}
        >
          <Text style={styles.addButtonText}>+</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  tabBar: {
    backgroundColor: colors.card,
    borderTopColor: 'rgba(255,255,255,0.7)',
    borderTopWidth: 1,
    paddingTop: 8,
    ...shadows.soft,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  addButton: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.accentBlue,
    borderColor: colors.card,
    borderRadius: radii.plus,
    borderWidth: 5,
    height: 64,
    justifyContent: 'center',
    position: 'absolute',
    width: 64,
    ...shadows.soft,
  },
  addButtonText: {
    color: colors.card,
    fontSize: 36,
    fontWeight: '600',
    lineHeight: 40,
    marginTop: -4,
  },
});
