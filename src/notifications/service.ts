import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { components } from '@/api/schema';
import i18n from '@/i18n';
import { vehicleTitle } from '@/lib/useFormatter';

import { type NotificationPrefs, saveLastReminderStates } from './prefs';
import { planReminderNotifications, REMINDER_CHANNEL_ID, type Reminder } from './scheduler';

type Vehicle = components['schemas']['Vehicle'];

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureReminderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: i18n.t('notifications.channelName'),
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200, 150, 200],
  });
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getNotificationPermissionState(): Promise<PermissionState> {
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) return 'granted';
  if (settings.canAskAgain) return 'undetermined';
  return 'denied';
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  await ensureReminderChannel();
  const result = await Notifications.requestPermissionsAsync();
  if (result.granted) return 'granted';
  if (result.canAskAgain) return 'undetermined';
  return 'denied';
}

export async function cancelAllReminderNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Replaces all scheduled local notifications with fresh triggers derived from
 * the server's current reminders and vehicles.
 */
export async function syncReminderNotifications(
  reminders: readonly Reminder[],
  vehicles: readonly Vehicle[],
  prefs: NotificationPrefs,
): Promise<number> {
  await ensureReminderChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const states: Record<number, string> = {};
  for (const r of reminders) {
    states[r.id] = r.state;
  }
  await saveLastReminderStates(states);

  if (!prefs.enabled) return 0;

  const perm = await getNotificationPermissionState();
  if (perm !== 'granted') return 0;

  const vehicleNames = new Map<number, string>(vehicles.map((v) => [v.id, vehicleTitle(v)]));
  const planned = planReminderNotifications(reminders, vehicleNames, {
    now: new Date(),
    defaultLeadDays: prefs.defaultLeadDays,
  });

  for (const item of planned) {
    const title =
      item.kind === 'overdue'
        ? i18n.t('notifications.overdueTitle', { title: item.reminderTitle })
        : i18n.t('notifications.dueSoonTitle', { title: item.reminderTitle });
    const body =
      item.kind === 'overdue'
        ? i18n.t('notifications.overdueBody', {
            vehicle: item.vehicleName,
            date: item.dueDateIso,
          })
        : i18n.t('notifications.dueSoonBody', {
            vehicle: item.vehicleName,
            date: item.dueDateIso,
          });

    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: {
        title,
        body,
        data: {
          reminderId: item.reminderId,
          vehicleId: item.vehicleId,
          kind: item.kind,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.triggerDate,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });
  }

  return planned.length;
}

/**
 * Fires an immediate local notification when a km/hour-based reminder transitions
 * into `due_soon` or `overdue` during a background refresh.
 */
export async function notifyImmediateReminder(
  reminder: Reminder,
  vehicleName: string,
): Promise<void> {
  await ensureReminderChannel();
  const isOverdue = reminder.state === 'overdue';
  const title = isOverdue
    ? i18n.t('notifications.overdueTitle', { title: reminder.title })
    : i18n.t('notifications.dueSoonTitle', { title: reminder.title });
  const body = isOverdue
    ? i18n.t('notifications.kmOverdueBody', { vehicle: vehicleName })
    : i18n.t('notifications.kmDueSoonBody', { vehicle: vehicleName });

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: {
        reminderId: reminder.id,
        vehicleId: reminder.vehicle_id,
        kind: reminder.state,
      },
    },
    trigger:
      Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : null,
  });
}
