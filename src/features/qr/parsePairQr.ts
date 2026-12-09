export type ParsedPairQr =
  | { ok: true; serverUrl: string; code: string }
  | { ok: false };

/**
 * Parses a torq mobile device-pairing QR code:
 * `torq://pair?server=<URL-encoded server>&code=<code>`
 */
export function parsePairQr(raw: string): ParsedPairQr {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false };
  }

  if (parsed.protocol.toLowerCase() !== 'torq:') return { ok: false };
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (host !== 'pair' && path !== 'pair') return { ok: false };

  const server = parsed.searchParams.get('server')?.trim() ?? '';
  const code = parsed.searchParams.get('code')?.trim() ?? '';
  if (!server || !code) return { ok: false };

  let serverParsed: URL;
  try {
    serverParsed = new URL(server);
  } catch {
    return { ok: false };
  }
  if (serverParsed.protocol !== 'https:' && serverParsed.protocol !== 'http:') {
    return { ok: false };
  }

  return { ok: true, serverUrl: server, code };
}
