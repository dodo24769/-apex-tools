import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local reminders for ward feeds and medications.
 *
 * Every function here swallows its own failures and reports them as a
 * boolean or an empty result. A reminder is a convenience; recording that a
 * dose was given is the clinical record. A denied permission, a missing
 * channel or an unsupported platform must never stop a dose being logged.
 *
 * Web has no scheduled local notifications, so it is a no-op there -- the
 * ward screen's own due pills still show what is overdue.
 */

const CHANNEL = 'ward-due';
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

let configured = false;

export async function configureNotifications(): Promise<void> {
  if (!supported || configured) return;
  configured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Ward feeds and medications',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
  } catch {
    configured = false;
  }
}

/** Asks only when not already granted. True when reminders can be shown. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/**
 * Schedules one reminder at `due`. A time already in the past is not
 * scheduled: that round is overdue now, and the ward screen says so in red --
 * a notification firing instantly for it would only add noise.
 * Returns the notification id, or null when nothing was scheduled.
 */
export async function scheduleReminder(input: { due: Date; title: string; body: string }): Promise<string | null> {
  if (!supported) return null;
  if (input.due.getTime() <= Date.now()) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: input.title, body: input.body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: input.due,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
      },
    });
  } catch {
    return null;
  }
}

export async function cancelReminders(ids: readonly string[]): Promise<void> {
  if (!supported) return;
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
}
