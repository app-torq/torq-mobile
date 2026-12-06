import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { buildUserAgent } from './client';

const MAX_DEVICE_NAME_LENGTH = 64;

export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.1.0';
}

export function getDeviceName(): string {
  const raw =
    Device.deviceName?.trim() ||
    Device.modelName?.trim() ||
    (Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android' : 'torq mobile');
  return raw.slice(0, MAX_DEVICE_NAME_LENGTH);
}

export function getAppUserAgent(): string {
  const platform =
    Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iOS' : Platform.OS;
  const osVersion = Device.osVersion ?? (Platform.Version ? String(Platform.Version) : null);
  const deviceModel = Device.modelName ?? null;
  return buildUserAgent({
    appVersion: getAppVersion(),
    platform,
    osVersion,
    deviceModel,
  });
}
