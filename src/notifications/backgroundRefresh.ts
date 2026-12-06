import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { createTorqClient, unwrapApiCall } from '@/api/client';
import { getAppUserAgent } from '@/api/deviceInfo';
import { loadStoredSession } from '@/auth/storage';
import { vehicleTitle } from '@/lib/useFormatter';

import { loadLastReminderStates, loadNotificationPrefs } from './prefs';
import { detectStateTransitions } from './scheduler';
import {
  getNotificationPermissionState,
  notifyImmediateReminder,
  syncReminderNotifications,
} from './service';

export const TORQ_REMINDER_REFRESH_TASK = 'torq-reminder-refresh';

let taskDefined = false;

export function defineReminderRefreshTask(): void {
  if (taskDefined) return;
  taskDefined = true;

  TaskManager.defineTask(TORQ_REMINDER_REFRESH_TASK, async () => {
    try {
      const prefs = await loadNotificationPrefs();
      if (!prefs.enabled) {
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const perm = await getNotificationPermissionState();
      if (perm !== 'granted') {
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const session = await loadStoredSession();
      if (!session.serverUrl || !session.token) {
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const client = createTorqClient({
        baseUrl: session.serverUrl,
        getToken: () => session.token,
        userAgent: getAppUserAgent(),
      });

      const [remindersRes, vehiclesRes, prevStates] = await Promise.all([
        unwrapApiCall(
          client.GET('/reminders', { params: { query: { include_paused: 'true' } } }),
        ),
        unwrapApiCall(client.GET('/vehicles', { params: { query: { archived: 'false' } } })),
        loadLastReminderStates(),
      ]);

      const reminders = remindersRes.items;
      const vehicles = vehiclesRes.items;
      const vehicleNames = new Map(vehicles.map((v) => [v.id, vehicleTitle(v)]));

      // Notify immediately for reminders that transitioned into due_soon/overdue
      // (especially km-based or hour-based reminders that can't be scheduled by date).
      const transitioned = detectStateTransitions(prevStates, reminders);
      for (const rem of transitioned) {
        const name = vehicleNames.get(rem.vehicle_id) ?? `#${rem.vehicle_id}`;
        await notifyImmediateReminder(rem, name);
      }

      await syncReminderNotifications(reminders, vehicles, prefs);
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundReminderRefresh(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(TORQ_REMINDER_REFRESH_TASK);
    if (!isRegistered) {
      await BackgroundTask.registerTaskAsync(TORQ_REMINDER_REFRESH_TASK, {
        minimumInterval: 60 * 12, // 12 hours (minutes)
      });
    }
  } catch {
    // Best effort: simulators or restricted devices may not support background tasks.
  }
}

export async function unregisterBackgroundReminderRefresh(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(TORQ_REMINDER_REFRESH_TASK);
    if (isRegistered) {
      await BackgroundTask.unregisterTaskAsync(TORQ_REMINDER_REFRESH_TASK);
    }
  } catch {
    // Best effort.
  }
}
