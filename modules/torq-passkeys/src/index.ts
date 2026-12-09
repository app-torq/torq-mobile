import { requireOptionalNativeModule } from 'expo-modules-core';

export type PasskeyErrorCode = 'cancelled' | 'no_credential' | 'unsupported' | 'failed';

export class PasskeyError extends Error {
  readonly code: PasskeyErrorCode;

  constructor(code: PasskeyErrorCode, message: string) {
    super(message);
    this.name = 'PasskeyError';
    this.code = code;
  }
}

interface NativeTorqPasskeys {
  isSupported: boolean;
  getPasskey: (requestJson: string) => Promise<string>;
  createPasskey: (requestJson: string) => Promise<string>;
}

const nativeModule = requireOptionalNativeModule<NativeTorqPasskeys>('TorqPasskeys');

export function isPasskeySupported(): boolean {
  return Boolean(nativeModule?.isSupported);
}

function unwrapPublicKeyOptions(options: Record<string, unknown>): Record<string, unknown> {
  const inner = options.publicKey;
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    return inner as Record<string, unknown>;
  }
  return options;
}

function classifyNativeError(err: unknown): PasskeyError {
  if (err instanceof PasskeyError) return err;
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'ERR_PASSKEY_CANCELLED') {
    return new PasskeyError('cancelled', message);
  }
  if (code === 'ERR_PASSKEY_NO_CREDENTIAL') {
    return new PasskeyError('no_credential', message);
  }
  if (code === 'ERR_PASSKEY_UNSUPPORTED') {
    return new PasskeyError('unsupported', message);
  }
  return new PasskeyError('failed', message);
}

export async function getPasskey(
  options: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!nativeModule?.isSupported) {
    throw new PasskeyError('unsupported', 'Passkeys are not supported on this device.');
  }
  try {
    const requestJson = JSON.stringify(unwrapPublicKeyOptions(options));
    const responseJson = await nativeModule.getPasskey(requestJson);
    return JSON.parse(responseJson) as Record<string, unknown>;
  } catch (err) {
    throw classifyNativeError(err);
  }
}

export async function createPasskey(
  options: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!nativeModule?.isSupported) {
    throw new PasskeyError('unsupported', 'Passkeys are not supported on this device.');
  }
  try {
    const requestJson = JSON.stringify(unwrapPublicKeyOptions(options));
    const responseJson = await nativeModule.createPasskey(requestJson);
    return JSON.parse(responseJson) as Record<string, unknown>;
  } catch (err) {
    throw classifyNativeError(err);
  }
}
