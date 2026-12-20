/**
 * Recordatorios en iOS/Android con expo-notifications (notificaciones locales:
 * llegan aunque la app esté cerrada y funcionan en Expo Go).
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

const CHANNEL = 'entrenamientos';
const TAG = 'ritmo-sesion';

export const notificationsNote = 'Los avisos llegan aunque la app esté cerrada.';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady = false;
async function ensureChannel() {
  if (channelReady || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Entrenamientos',
    importance: Notifications.AndroidImportance.HIGH,
  });
  channelReady = true;
}

export async function ensurePermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function cancelReminders(): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((p) => (p.content.data as { tag?: string } | null)?.tag === TAG)
      .map((p) => Notifications.cancelScheduledNotificationAsync(p.identifier)),
  );
}

export async function scheduleReminders(items: Reminder[]): Promise<number> {
  await ensureChannel();
  await cancelReminders();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;
  const now = Date.now();
  let n = 0;
  for (const it of items) {
    if (it.at.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: it.title, body: it.body, data: { tag: TAG, id: it.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.at, channelId: CHANNEL },
    });
    n++;
  }
  return n;
}

export async function sendTest(title: string, body: string): Promise<boolean> {
  if (!(await ensurePermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
  return true;
}
