import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { strings } from '@/localization';
import { useAppTheme } from '@/theme';

export default function TabLayout() {
  const { colors } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.tint,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: strings.tabs.dailyLog,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="today-outline"
              size={size}
              color={focused ? colors.tint : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: strings.tabs.reports,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="bar-chart-outline"
              size={size}
              color={focused ? colors.tint : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{
          title: strings.tabs.activities,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="list-outline"
              size={size}
              color={focused ? colors.tint : colors.tabInactive}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: strings.tabs.settings,
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name="settings-outline"
              size={size}
              color={focused ? colors.tint : colors.tabInactive}
            />
          ),
        }}
      />
    </Tabs>
  );
}
