import { Platform } from 'react-native';

import type { components } from '@/api/schema';
import i18n from '@/i18n';
import { vehicleTitle } from '@/lib/useFormatter';

import {
  cancelAllScheduledNotifications,
  configureForegroundPresentation,
  ensureChannel,
  getPermissionState,
  requestPermission,
  scheduleLocalNotification,
  type LocalNotificationPermissionState,
} from '../../modules/torq-local-notifications/src';
import { type NotificationPrefs, saveLastReminderStates } from './prefs';
import { planReminderNotifications, REMINDER_CHANNEL_ID, type Reminder } from './scheduler';

type Vehicle = components['schemas']['Vehicle'];

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  configureForegroundPresentation();
}

export async function ensureReminderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await ensureChannel(REMINDER_CHANNEL_ID, i18n.t('notifications.channelName'), [0, 200, 150, 200]);
}

export type PermissionState = LocalNotificationPermissionState;

export async function getNotificationPermissionState(): Promise<PermissionState> {
  return getPermissionState();
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  await ensureReminderChannel();
  return requestPermission();
}

export async function cancelAllReminderNotifications(): Promise<void> {
  await cancelAllScheduledNotifications();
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
  await cancelAllScheduledNotifications();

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

    await scheduleLocalNotification({
      identifier: item.identifier,
      title,
      body,
      channelId: REMINDER_CHANNEL_ID,
      triggerTimestampMs: item.triggerDate.getTime(),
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

  await scheduleLocalNotification({
    identifier: `torq-immediate-${reminder.id}-${reminder.state}`,
    title,
    body,
    channelId: REMINDER_CHANNEL_ID,
    triggerTimestampMs: null,
  });
}
