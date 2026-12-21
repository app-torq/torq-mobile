import createClient, { type Middleware } from 'openapi-fetch';

import { ApiError, networkError, parseApiError } from './errors';
import type { paths } from './schema';

export interface UserAgentInfo {
  appVersion: string;
  platform: 'Android' | 'iOS' | string;
  osVersion?: string | null;
  deviceModel?: string | null;
}

/**
 * Formats the User-Agent string recognized by torq's Devices list:
 * e.g. `torq/0.1.0 (Android 15; Pixel 8)` or `torq/0.1.0 (iOS 18.1; iPhone 15 Pro)`.
 */
export function buildUserAgent(info: UserAgentInfo): string {
  const osPart = info.osVersion ? `${info.platform} ${info.osVersion}` : info.platform;
  const details = info.deviceModel ? `${osPart}; ${info.deviceModel}` : osPart;
  return `torq/${info.appVersion} (${details})`;
}

export interface TorqClientOptions {
  baseUrl: string;
  getToken?: () => string | null;
  getLanguage?: () => string | null | undefined;
  userAgent: string;
  onUnauthorized?: () => void;
  onMfaSetupRequired?: () => void;
  fetch?: typeof globalThis.fetch;
}

function needsCsrfHeader(method: string): boolean {
  const upper = method.toUpperCase();
  return upper !== 'GET' && upper !== 'HEAD';
}

export function createTorqClient(options: TorqClientOptions) {
  const apiBase = `${options.baseUrl.replace(/\/+$/, '')}/api/v1`;

  const client = createClient<paths>({
    baseUrl: apiBase,
    fetch: options.fetch,
  });

  const authMiddleware: Middleware = {
    onRequest({ request }) {
      request.headers.set('User-Agent', options.userAgent);
      request.headers.set('Accept', 'application/json');

      const lang = options.getLanguage?.();
      if (lang) {
        request.headers.set('Accept-Language', lang);
      }

      const token = options.getToken?.();
      if (token) {
        request.headers.set('Authorization', `Bearer ${token}`);
      } else if (needsCsrfHeader(request.method)) {
        request.headers.set('X-Torq-Request', '1');
      }
      // Return undefined so openapi-fetch keeps the mutated request without
      // running an instanceof check across polyfilled Request classes.
    },
    async onResponse({ response }) {
      if (response.status === 401 || response.status === 403) {
        try {
          const cloned = response.clone();
          const body: unknown = await cloned.json();
          const err = parseApiError(response.status, body);
          if (response.status === 401 && err.code === 'auth.unauthenticated') {
            options.onUnauthorized?.();
          } else if (response.status === 403 && err.code === 'auth.mfa_setup_required') {
            options.onMfaSetupRequired?.();
          }
        } catch {
          // Non-JSON error body; leave for caller to handle via unwrapResponse.
        }
      }
      // Return undefined: Expo's `expo/fetch` returns a FetchResponse that is
      // not `instanceof globalThis.Response`, which causes openapi-fetch to
      // throw if `onResponse` returns it.
    },
  };

  client.use(authMiddleware);
  return client;
}

export type TorqClient = ReturnType<typeof createTorqClient>;

/**
 * Unwraps an openapi-fetch result, throwing a typed ApiError on HTTP errors
 * or network failures.
 */
export async function unwrapApiCall<T>(
  promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await promise;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw networkError();
  }

  if (!result.response.ok) {
    throw parseApiError(result.response.status, result.error);
  }

  return result.data as T;
}
