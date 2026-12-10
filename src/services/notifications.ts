import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Memory } from '@/db/memories';
import { planReminders } from '@/lib/reminders';

/**
 * Reminders are local notifications computed from the user's own data — nothing leaves the device.
 * The schedule is a rolling window (see planReminders), rebuilt whenever memories change or the app opens.
 */
const CHANNEL_ID = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function notificationsAllowed(): Promise<boolean> {
  const status = await Notifications.getPermissionsAsync();
  // eslint-disable-next-line import/namespace -- re-exported enum; the plugin can't follow `export *`
  return status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/** Shows the system prompt once; afterwards the user must change it in Settings. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Hatırlatıcılar',
      // eslint-disable-next-line import/namespace -- re-exported enum; the plugin can't follow `export *`
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return res.granted;
}

export async function rescheduleReminders(memories: Memory[], enabled: boolean): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled || !(await notificationsAllowed())) return;
  for (const r of planReminders(memories)) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { memoryId: r.memoryId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
  }
}
