import { isApiError } from '@/api/errors';

import i18n from './index';

/**
 * Translates a torq API error code (or ApiError instance) via the synced
 * `errors` namespace, never exposing raw dotted codes to the user.
 */
export function translateErrorCode(
  code: string,
  params?: Record<string, string | number>,
): string {
  const key = `errors:${code}`;
  if (i18n.exists(key)) {
    return params ? i18n.t(key, params) : i18n.t(key);
  }
  return i18n.t('errors:generic');
}

export function translateError(error: unknown): string {
  if (isApiError(error)) {
    return translateErrorCode(error.code, error.params);
  }
  return i18n.t('errors:generic');
}
