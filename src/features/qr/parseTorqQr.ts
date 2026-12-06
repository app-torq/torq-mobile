export type ParsedTorqQr =
  | { kind: 'vehicle'; vehicleId: number }
  | { kind: 'share'; url: string; token: string }
  | { kind: 'wrong_server'; origin: string }
  | { kind: 'invalid' };

/**
 * Parses a scanned QR code payload against the connected torq server URL.
 * Recognizes:
 * - `<serverUrl>/vehicles/<id>` (printed vehicle QR labels)
 * - `<serverUrl>/s/<token>` (public vehicle share link QR codes)
 */
export function parseTorqQr(raw: string, connectedServerUrl: string | null): ParsedTorqQr {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: 'invalid' };

  let scanned: URL;
  try {
    scanned = new URL(trimmed);
  } catch {
    return { kind: 'invalid' };
  }

  if (scanned.protocol !== 'https:' && scanned.protocol !== 'http:') {
    return { kind: 'invalid' };
  }

  let serverBasePath = '';
  let serverOrigin: string | null = null;
  if (connectedServerUrl) {
    try {
      const server = new URL(connectedServerUrl);
      serverOrigin = server.origin.toLowerCase();
      serverBasePath = server.pathname.replace(/\/+$/, '');
    } catch {
      serverOrigin = null;
    }
  }

  const rawPath = scanned.pathname.replace(/\/+$/, '');
  const relativePath =
    serverBasePath && rawPath.startsWith(serverBasePath)
      ? rawPath.slice(serverBasePath.length)
      : rawPath;

  const vehicleMatch = /^\/vehicles\/(\d+)$/.exec(relativePath);
  const shareMatch = /^\/s\/([A-Za-z0-9_-]{8,128})$/.exec(relativePath);

  if (!vehicleMatch && !shareMatch) {
    return { kind: 'invalid' };
  }

  if (serverOrigin && scanned.origin.toLowerCase() !== serverOrigin) {
    return { kind: 'wrong_server', origin: scanned.origin };
  }

  if (vehicleMatch) {
    const vehicleId = Number(vehicleMatch[1]);
    if (!Number.isSafeInteger(vehicleId) || vehicleId <= 0) {
      return { kind: 'invalid' };
    }
    return { kind: 'vehicle', vehicleId };
  }

  return {
    kind: 'share',
    url: scanned.toString(),
    token: shareMatch![1] ?? '',
  };
}
