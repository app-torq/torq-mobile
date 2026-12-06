export type ServerUrlResult =
  | { ok: true; url: string; isLocal: boolean }
  | { ok: false; reason: 'empty' | 'invalid' | 'https_required' };

const LOCAL_SUFFIXES = [
  '.local',
  '.lan',
  '.home.arpa',
  '.localdomain',
  '.internal',
  '.fritz.box',
];

function isPrivateIpv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const c = Number(m[3]);
  const d = Number(m[4]);
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;

  // 127.0.0.0/8 loopback
  if (a === 127) return true;
  // 10.0.0.0/8 RFC 1918 (includes Android emulator host 10.0.2.2)
  if (a === 10) return true;
  // 172.16.0.0/12 RFC 1918
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 RFC 1918
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 link-local
  if (a === 169 && b === 254) return true;
  // 100.64.0.0/10 CGNAT / Tailscale
  if (a === 100 && b >= 64 && b <= 127) return true;

  return false;
}

export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1') return true;
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return host.includes(':');
  }
  if (isPrivateIpv4(host)) return true;
  return LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * Normalizes a user-entered server address into an origin+basePath without a
 * trailing slash or `/api/v1` suffix. Defaults to `https://` when omitted and
 * rejects `http://` for public hosts.
 */
export function normalizeServerUrl(input: string): ServerUrlResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'invalid' };
  }

  if (!parsed.hostname) {
    return { ok: false, reason: 'invalid' };
  }

  const local = isLocalHost(parsed.hostname);
  if (parsed.protocol === 'http:' && !local) {
    return { ok: false, reason: 'https_required' };
  }

  let pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname.endsWith('/api/v1')) {
    pathname = pathname.slice(0, -'/api/v1'.length);
  }

  return {
    ok: true,
    url: `${parsed.origin}${pathname}`,
    isLocal: local,
  };
}
