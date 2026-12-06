import type { components } from '@/api/schema';
import { normalizeServerUrl } from '@/api/serverUrl';

export type ServerInfo = components['schemas']['ServerInfo'];

export const DEMO_SERVER_URL = 'https://demo.torq-app.tech';
export const DEMO_CREDENTIALS = {
  username: 'demo',
  password: 'password123',
} as const;

export type ProbeFailureReason =
  | 'empty'
  | 'invalid_url'
  | 'https_required'
  | 'unreachable'
  | 'not_torq'
  | 'too_old';

export type ProbeResult =
  | { ok: true; serverUrl: string; info: ServerInfo }
  | { ok: false; reason: ProbeFailureReason };

function isServerInfo(value: unknown): value is ServerInfo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.version === 'string' &&
    typeof obj.api_version === 'number' &&
    typeof obj.token_auth === 'boolean' &&
    typeof obj.setup_required === 'boolean' &&
    typeof obj.demo_mode === 'boolean'
  );
}

export interface ProbeOptions {
  userAgent: string;
  fetch?: typeof globalThis.fetch;
}

/**
 * Normalizes a server address and probes `GET /api/v1/instance` to verify that
 * the target is a compatible torq server (v1.1.0+, api_version >= 1, token_auth).
 */
export async function probeServer(
  rawInput: string,
  options: ProbeOptions,
): Promise<ProbeResult> {
  const normalized = normalizeServerUrl(rawInput);
  if (!normalized.ok) {
    if (normalized.reason === 'empty') return { ok: false, reason: 'empty' };
    if (normalized.reason === 'https_required') {
      return { ok: false, reason: 'https_required' };
    }
    return { ok: false, reason: 'invalid_url' };
  }

  const fetchImpl = options.fetch ?? globalThis.fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${normalized.url}/api/v1/instance`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': options.userAgent,
      },
    });
  } catch {
    return { ok: false, reason: 'unreachable' };
  }

  // Servers older than torq 1.1.0 (API level 0) do not implement /api/v1/instance.
  if (response.status === 404) {
    return { ok: false, reason: 'too_old' };
  }

  if (!response.ok) {
    return { ok: false, reason: 'not_torq' };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, reason: 'not_torq' };
  }

  if (!isServerInfo(body)) {
    return { ok: false, reason: 'not_torq' };
  }

  if (body.api_version < 1 || !body.token_auth) {
    return { ok: false, reason: 'too_old' };
  }

  return {
    ok: true,
    serverUrl: normalized.url,
    info: body,
  };
}
