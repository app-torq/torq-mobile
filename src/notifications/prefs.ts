import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY = 'torq.notifications.prefs.v1';
const LAST_STATES_KEY = 'torq.notifications.lastStates.v1';

export interface NotificationPrefs {
  enabled: boolean;
  defaultLeadDays: number;
  prompted: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  defaultLeadDays: 14,
  prompted: false,
};

export async function loadNotificationPrefs(): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_NOTIFICATION_PREFS.enabled,
      defaultLeadDays:
        typeof parsed.defaultLeadDays === 'number' && parsed.defaultLeadDays >= 1
          ? parsed.defaultLeadDays
          : DEFAULT_NOTIFICATION_PREFS.defaultLeadDays,
      prompted:
        typeof parsed.prompted === 'boolean' ? parsed.prompted : DEFAULT_NOTIFICATION_PREFS.prompted,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function loadLastReminderStates(): Promise<Record<number, string>> {
  try {
    const raw = await AsyncStorage.getItem(LAST_STATES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const out: Record<number, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      if (Number.isFinite(id) && typeof v === 'string') {
        out[id] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function saveLastReminderStates(states: Record<number, string>): Promise<void> {
  await AsyncStorage.setItem(LAST_STATES_KEY, JSON.stringify(states));
}
