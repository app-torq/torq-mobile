export type ParsedTorqQr =
  | { kind: 'vehicle'; vehicleId: number }
  | { kind: 'tool_location'; locationId: number }
  | { kind: 'tool_unit'; unitId: number }
  | { kind: 'tool_compartment'; compartmentId: number }
  | { kind: 'share'; url: string; token: string }
  | { kind: 'wrong_server'; origin: string }
  | { kind: 'invalid' };

/**
 * Parses a scanned QR code payload against the connected torq server URL.
 * Recognizes:
 * - `<serverUrl>/vehicles/<id>` (printed vehicle QR labels)
 * - `<serverUrl>/tools/locations/<id>` (tool storage location QR labels)
 * - `<serverUrl>/tools/units/<id>` (tool storage unit QR labels)
 * - `<serverUrl>/tools/compartments/<id>` (tool storage compartment QR labels)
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
  const toolLocationMatch = /^\/tools\/locations\/(\d+)$/.exec(relativePath);
  const toolUnitMatch = /^\/tools\/units\/(\d+)$/.exec(relativePath);
  const toolCompartmentMatch = /^\/tools\/compartments\/(\d+)$/.exec(relativePath);
  const shareMatch = /^\/s\/([A-Za-z0-9_-]{8,128})$/.exec(relativePath);

  if (
    !vehicleMatch &&
    !toolLocationMatch &&
    !toolUnitMatch &&
    !toolCompartmentMatch &&
    !shareMatch
  ) {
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

  if (toolLocationMatch) {
    const locationId = Number(toolLocationMatch[1]);
    if (!Number.isSafeInteger(locationId) || locationId <= 0) {
      return { kind: 'invalid' };
    }
    return { kind: 'tool_location', locationId };
  }

  if (toolUnitMatch) {
    const unitId = Number(toolUnitMatch[1]);
    if (!Number.isSafeInteger(unitId) || unitId <= 0) {
      return { kind: 'invalid' };
    }
    return { kind: 'tool_unit', unitId };
  }

  if (toolCompartmentMatch) {
    const compartmentId = Number(toolCompartmentMatch[1]);
    if (!Number.isSafeInteger(compartmentId) || compartmentId <= 0) {
      return { kind: 'invalid' };
    }
    return { kind: 'tool_compartment', compartmentId };
  }

  return {
    kind: 'share',
    url: scanned.toString(),
    token: shareMatch![1] ?? '',
  };
}
