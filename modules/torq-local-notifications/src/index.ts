import { requireOptionalNativeModule } from 'expo-modules-core';
import { PermissionsAndroid, Platform } from 'react-native';

export type LocalNotificationPermissionState = 'granted' | 'denied' | 'undetermined';

export interface ScheduleLocalNotificationInput {
  identifier: string;
  title: string;
  body: string;
  channelId: string;
  triggerTimestampMs?: number | null;
}

interface NativeTorqLocalNotifications {
  configureForegroundPresentation?: () => void;
  ensureChannel: (channelId: string, name: string, vibrationPattern?: number[] | null) => Promise<void>;
  getPermissionState: () => Promise<LocalNotificationPermissionState>;
  requestPermission?: () => Promise<LocalNotificationPermissionState>;
  scheduleNotification: (
    identifier: string,
    title: string,
    body: string,
    channelId: string,
    triggerTimestampMs: number | null,
  ) => Promise<void>;
  cancelAllScheduledNotifications: () => Promise<void>;
}

const nativeModule = requireOptionalNativeModule<NativeTorqLocalNotifications>('TorqLocalNotifications');

let androidDeniedPermanently = false;

export function configureForegroundPresentation(): void {
  nativeModule?.configureForegroundPresentation?.();
}

export async function ensureChannel(
  channelId: string,
  name: string,
  vibrationPattern?: number[],
): Promise<void> {
  if (Platform.OS !== 'android' || !nativeModule) return;
  await nativeModule.ensureChannel(channelId, name, vibrationPattern ?? null);
}

export async function getPermissionState(): Promise<LocalNotificationPermissionState> {
  if (!nativeModule) return 'undetermined';
  const state = await nativeModule.getPermissionState();
  if (Platform.OS === 'android' && state === 'undetermined' && androidDeniedPermanently) {
    return 'denied';
  }
  return state;
}

export async function requestPermission(): Promise<LocalNotificationPermissionState> {
  if (!nativeModule) return 'undetermined';

  if (Platform.OS === 'android') {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version);
    if (apiLevel >= 33) {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        androidDeniedPermanently = false;
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        androidDeniedPermanently = true;
        return 'denied';
      }
      return 'undetermined';
    }
    return nativeModule.getPermissionState();
  }

  if (nativeModule.requestPermission) {
    return nativeModule.requestPermission();
  }
  return 'undetermined';
}

export async function scheduleLocalNotification(input: ScheduleLocalNotificationInput): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.scheduleNotification(
    input.identifier,
    input.title,
    input.body,
    input.channelId,
    input.triggerTimestampMs ?? null,
  );
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.cancelAllScheduledNotifications();
}
