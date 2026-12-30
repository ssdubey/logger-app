import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Temporary: registers `runBigIntSmokeTest` on the global object in development.
import '@/dev/bigint-smoke-test';
import { AppDependenciesProvider } from '@/providers';
import { useAppTheme } from '@/theme';

export default function RootLayout() {
  const { mode, colors } = useAppTheme();

  return (
    <SafeAreaProvider>
      <AppDependenciesProvider>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="category-form"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.textPrimary,
            }}
          />
          <Stack.Screen
            name="activity-form"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.textPrimary,
            }}
          />
        </Stack>
      </AppDependenciesProvider>
    </SafeAreaProvider>
  );
}
