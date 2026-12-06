import { useEffect } from 'react';

import { canSeeArea, useAuth } from '@/auth';
import { useReminders, useVehicles } from '@/features/read/hooks';

import {
  registerBackgroundReminderRefresh,
  unregisterBackgroundReminderRefresh,
} from './backgroundRefresh';
import { loadNotificationPrefs } from './prefs';
import {
  cancelAllReminderNotifications,
  configureNotificationHandler,
  ensureReminderChannel,
  getNotificationPermissionState,
  syncReminderNotifications,
} from './service';

/**
 * Keeps local reminder notifications in sync with fetched reminders & vehicles.
 * Never requests notification permission at launch (permission is asked in context
 * when the user first opens Reminders or toggles notifications in Settings).
 */
export function NotificationsSync() {
  const { status, user } = useAuth();
  const canViewReminders = status === 'authenticated' && canSeeArea(user, 'reminders.view');

  const remindersQuery = useReminders();
  const vehiclesQuery = useVehicles();

  useEffect(() => {
    configureNotificationHandler();
    void ensureReminderChannel();
  }, []);

  useEffect(() => {
    if (status === 'signed_out' || status === 'unconfigured') {
      void cancelAllReminderNotifications();
      void unregisterBackgroundReminderRefresh();
    }
  }, [status]);

  useEffect(() => {
    if (!canViewReminders || !remindersQuery.data || !vehiclesQuery.data) return;
    let cancelled = false;

    async function sync() {
      const prefs = await loadNotificationPrefs();
      const perm = await getNotificationPermissionState();
      if (cancelled) return;

      await syncReminderNotifications(remindersQuery.data!, vehiclesQuery.data!, prefs);
      if (prefs.enabled && perm === 'granted') {
        await registerBackgroundReminderRefresh();
      } else {
        await unregisterBackgroundReminderRefresh();
      }
    }

    void sync();
    return () => {
      cancelled = true;
    };
  }, [canViewReminders, remindersQuery.data, vehiclesQuery.data]);

  return null;
}
