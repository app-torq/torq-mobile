import { isPasskeySupported } from '../../modules/torq-passkeys/src';

/** Minimum server API level for native Android passkeys and QR device pairing (torq v1.31.0). */
export const PASSKEY_MIN_API_VERSION = 30;
export const QR_PAIRING_MIN_API_VERSION = 30;

export interface PasskeyCapabilityInput {
  apiVersion?: number | null;
  serverUrl?: string | null;
  /** Override native platform check (for unit tests). */
  nativeSupported?: boolean;
}

/**
 * Passkeys are offered only when:
 * - the device supports native passkeys without Play Services (Android 14+ / iOS 16+),
 * - the server is at API level 30+ (torq v1.31.0+, serving /.well-known/assetlinks.json),
 * - the server URL uses HTTPS (WebAuthn requires a secure origin).
 */
export function canUsePasskeys({
  apiVersion,
  serverUrl,
  nativeSupported = isPasskeySupported(),
}: PasskeyCapabilityInput): boolean {
  if (!nativeSupported) return false;
  if (typeof apiVersion !== 'number' || apiVersion < PASSKEY_MIN_API_VERSION) return false;
  if (!serverUrl || !serverUrl.toLowerCase().startsWith('https://')) return false;
  return true;
}

export function canUseQrPairing(apiVersion?: number | null): boolean {
  if (apiVersion === undefined || apiVersion === null) return true;
  return apiVersion >= QR_PAIRING_MIN_API_VERSION;
}
