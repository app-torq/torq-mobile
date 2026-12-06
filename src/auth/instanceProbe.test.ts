import { probeServer } from './instanceProbe';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const VALID_SERVER_INFO = {
  version: '1.25.0',
  api_version: 24,
  token_auth: true,
  setup_required: false,
  demo_mode: false,
  max_upload_mb: 10,
  public_links: true,
  passkeys: false,
  spec_autofill: false,
  branding: {
    name: 'My Garage',
    tagline: '',
    logo_url: null,
  },
};

describe('probeServer', () => {
  const userAgent = 'torq/0.1.0 (Android 15; Pixel 8)';

  it('rejects empty, invalid, and public HTTP addresses before fetching', async () => {
    const fetchMock = jest.fn();

    expect(await probeServer('   ', { userAgent, fetch: fetchMock })).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(await probeServer('http://torq.example.com', { userAgent, fetch: fetchMock })).toEqual({
      ok: false,
      reason: 'https_required',
    });
    expect(await probeServer('ftp://torq.example.com', { userAgent, fetch: fetchMock })).toEqual({
      ok: false,
      reason: 'invalid_url',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns unreachable on network error', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const res = await probeServer('https://torq.example.com', { userAgent, fetch: fetchMock });
    expect(res).toEqual({ ok: false, reason: 'unreachable' });
  });

  it('returns too_old on 404 (server older than v1.1.0)', async () => {
    const fetchMock = jest.fn().mockResolvedValue(new Response('Not Found', { status: 404 }));
    const res = await probeServer('torq.example.com', { userAgent, fetch: fetchMock });
    expect(res).toEqual({ ok: false, reason: 'too_old' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://torq.example.com/api/v1/instance',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'User-Agent': userAgent }),
      }),
    );
  });

  it('returns not_torq on non-JSON or unrelated JSON responses', async () => {
    const htmlFetch = jest.fn().mockResolvedValue(new Response('<html>hi</html>', { status: 200 }));
    expect(await probeServer('https://example.com', { userAgent, fetch: htmlFetch })).toEqual({
      ok: false,
      reason: 'not_torq',
    });

    const otherJsonFetch = jest.fn().mockResolvedValue(jsonResponse({ hello: 'world' }));
    expect(await probeServer('https://example.com', { userAgent, fetch: otherJsonFetch })).toEqual({
      ok: false,
      reason: 'not_torq',
    });
  });

  it('returns too_old when api_version < 1 or token_auth is false', async () => {
    const noTokenFetch = jest
      .fn()
      .mockResolvedValue(jsonResponse({ ...VALID_SERVER_INFO, token_auth: false }));
    expect(await probeServer('https://torq.example.com', { userAgent, fetch: noTokenFetch })).toEqual(
      { ok: false, reason: 'too_old' },
    );

    const oldApiFetch = jest
      .fn()
      .mockResolvedValue(jsonResponse({ ...VALID_SERVER_INFO, api_version: 0 }));
    expect(await probeServer('https://torq.example.com', { userAgent, fetch: oldApiFetch })).toEqual({
      ok: false,
      reason: 'too_old',
    });
  });

  it('returns ServerInfo for valid server, including setup_required and demo_mode', async () => {
    const demoInfo = { ...VALID_SERVER_INFO, demo_mode: true, setup_required: false };
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(demoInfo));

    const res = await probeServer('demo.torq-app.tech/', { userAgent, fetch: fetchMock });
    expect(res).toEqual({
      ok: true,
      serverUrl: 'https://demo.torq-app.tech',
      info: demoInfo,
    });
  });

  it('allows local network HTTP addresses', async () => {
    const setupInfo = { ...VALID_SERVER_INFO, setup_required: true };
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(setupInfo));

    const res = await probeServer('http://10.0.2.2:8080/api/v1', { userAgent, fetch: fetchMock });
    expect(res).toEqual({
      ok: true,
      serverUrl: 'http://10.0.2.2:8080',
      info: setupInfo,
    });
  });
});
