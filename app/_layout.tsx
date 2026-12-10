import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LockGate } from '@/components/LockGate';
import { AppStateProvider, useApp } from '@/state/AppState';
import { useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function openFromNotification(response: Notifications.NotificationResponse | null) {
  const id = response?.notification.request.content.data?.memoryId;
  if (typeof id === 'number') router.push({ pathname: '/memory/[id]', params: { id: String(id) } });
}

function RootStack() {
  const t = useTheme();
  const { ready } = useApp();

  useEffect(() => {
    if (!ready) return;
    void SplashScreen.hideAsync();
    openFromNotification(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => sub.remove();
  }, [ready]);

  if (!ready) return null;

  return (
    <LockGate>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.background },
          // Swipe back from anywhere on the screen, not just the edge — one-handed friendly.
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="memory/[id]" />
        <Stack.Screen name="memory/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
    </LockGate>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppStateProvider>
          <RootStack />
        </AppStateProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
