import { buildUserAgent, createTorqClient, unwrapApiCall } from './client';
import { ApiError } from './errors';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('buildUserAgent', () => {
  it('formats torq user agent with platform, OS version, and device model', () => {
    expect(
      buildUserAgent({
        appVersion: '0.1.0',
        platform: 'Android',
        osVersion: '15',
        deviceModel: 'Pixel 8',
      }),
    ).toBe('torq/0.1.0 (Android 15; Pixel 8)');
  });

  it('omits missing OS version or model cleanly', () => {
    expect(buildUserAgent({ appVersion: '1.0.0', platform: 'Android' })).toBe(
      'torq/1.0.0 (Android)',
    );
  });
});

describe('createTorqClient', () => {
  it('attaches User-Agent and Bearer token on authenticated calls', async () => {
    let seenRequest: Request | undefined;
    const mockFetch: typeof fetch = async (input) => {
      seenRequest = input instanceof Request ? input : new Request(input);
      return jsonResponse({
        version: '1.25.0',
        api_version: 24,
        setup_required: false,
        demo_mode: false,
        token_auth: true,
      });
    };

    const client = createTorqClient({
      baseUrl: 'https://demo.torq-app.tech',
      getToken: () => 'secret-token',
      getLanguage: () => 'ca',
      userAgent: 'torq/0.1.0 (Android 15; Pixel 8)',
      fetch: mockFetch,
    });

    const data = await unwrapApiCall(client.GET('/instance'));
    expect(data.api_version).toBe(24);
    expect(seenRequest?.url).toBe('https://demo.torq-app.tech/api/v1/instance');
    expect(seenRequest?.headers.get('User-Agent')).toBe('torq/0.1.0 (Android 15; Pixel 8)');
    expect(seenRequest?.headers.get('Authorization')).toBe('Bearer secret-token');
    expect(seenRequest?.headers.get('Accept-Language')).toBe('ca');
  });

  it('sends X-Torq-Request: 1 on unauthenticated login and fires callbacks on 401/403', async () => {
    const onUnauthorized = jest.fn();
    const onMfaSetupRequired = jest.fn();
    let seenHeaders: Headers | undefined;

    const mockFetch: typeof fetch = async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      seenHeaders = req.headers;
      if (req.url.endsWith('/auth/login')) {
        return jsonResponse({ error: { code: 'auth.unauthenticated' } }, 401);
      }
      return jsonResponse({ error: { code: 'auth.mfa_setup_required' } }, 403);
    };

    const client = createTorqClient({
      baseUrl: 'https://demo.torq-app.tech',
      getToken: () => null,
      userAgent: 'torq/0.1.0 (Android 15; Pixel 8)',
      onUnauthorized,
      onMfaSetupRequired,
      fetch: mockFetch,
    });

    await expect(
      unwrapApiCall(
        client.POST('/auth/login', {
          body: { username: 'demo', password: 'wrong', token: true },
        }),
      ),
    ).rejects.toMatchObject({ status: 401, code: 'auth.unauthenticated' });

    expect(seenHeaders?.get('X-Torq-Request')).toBe('1');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await expect(unwrapApiCall(client.GET('/vehicles'))).rejects.toBeInstanceOf(ApiError);
    expect(onMfaSetupRequired).toHaveBeenCalledTimes(1);
  });

  it('works with Expo FetchResponse objects that are not instanceof global Response', async () => {
    const payload = { token: 'tok_demo', user: { id: 1 }, instance: { api_version: 24 } };
    // Simulate expo/fetch FetchResponse (not instanceof globalThis.Response).
    const expoLikeResponse = {
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      json: async () => payload,
      text: async () => JSON.stringify(payload),
      clone: () => expoLikeResponse,
    } as unknown as Response;

    expect(expoLikeResponse instanceof Response).toBe(false);

    const mockFetch: typeof fetch = async () => expoLikeResponse;
    const client = createTorqClient({
      baseUrl: 'https://demo.torq-app.tech',
      getToken: () => null,
      userAgent: 'torq/0.1.0 (Android 15; Pixel 8)',
      fetch: mockFetch,
    });

    const data = await unwrapApiCall(
      client.POST('/auth/login', {
        body: { username: 'demo', password: 'password123', token: true },
      }),
    );
    expect(data.token).toBe('tok_demo');
  });

  it('sends X-Torq-Request: 1 on unauthenticated device-link claim and passkey endpoints, but not on GET or authenticated calls', async () => {
    const seen: { url: string; method: string; csrf: string | null; auth: string | null }[] = [];
    let token: string | null = null;

    const mockFetch: typeof fetch = async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      seen.push({
        url: req.url,
        method: req.method,
        csrf: req.headers.get('X-Torq-Request'),
        auth: req.headers.get('Authorization'),
      });
      return jsonResponse({ token: 'tok_paired', user: { id: 1 } });
    };

    const client = createTorqClient({
      baseUrl: 'https://demo.torq-app.tech',
      getToken: () => token,
      userAgent: 'torq/1.6.2 (Android 15; Pixel 8)',
      fetch: mockFetch,
    });

    await unwrapApiCall(
      client.POST('/auth/device-link/claim', {
        body: { code: 'PAIR-CODE', device_name: 'Pixel 8' },
      }),
    );
    await unwrapApiCall(client.POST('/auth/passkey/options'));
    await unwrapApiCall(client.GET('/instance'));

    token = 'tok_paired';
    await unwrapApiCall(client.POST('/me/device-link'));

    expect(seen).toEqual([
      {
        url: 'https://demo.torq-app.tech/api/v1/auth/device-link/claim',
        method: 'POST',
        csrf: '1',
        auth: null,
      },
      {
        url: 'https://demo.torq-app.tech/api/v1/auth/passkey/options',
        method: 'POST',
        csrf: '1',
        auth: null,
      },
      {
        url: 'https://demo.torq-app.tech/api/v1/instance',
        method: 'GET',
        csrf: null,
        auth: null,
      },
      {
        url: 'https://demo.torq-app.tech/api/v1/me/device-link',
        method: 'POST',
        csrf: null,
        auth: 'Bearer tok_paired',
      },
    ]);
  });
});
