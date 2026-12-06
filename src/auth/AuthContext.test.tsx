import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';

import { AuthProvider, useAuth } from './AuthContext';
import * as storage from './storage';

jest.mock('./storage', () => ({
  loadStoredSession: jest.fn(),
  saveServerUrl: jest.fn().mockResolvedValue(undefined),
  clearServerUrl: jest.fn().mockResolvedValue(undefined),
  saveToken: jest.fn().mockResolvedValue(undefined),
  clearToken: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/api/deviceInfo', () => ({
  getAppVersion: () => '0.1.0',
  getDeviceName: () => 'Pixel 8',
  getAppUserAgent: () => 'torq/0.1.0 (Android 15; Pixel 8)',
}));

const mockStorage = storage as jest.Mocked<typeof storage>;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_SERVER_INFO = {
  version: '1.25.0',
  api_version: 24,
  token_auth: true,
  setup_required: false,
  demo_mode: false,
  max_upload_mb: 10,
  public_links: true,
  passkeys: false,
  spec_autofill: false,
  branding: { name: 'Garage', tagline: '', logo_url: null },
};

const SAMPLE_ME = {
  token: 'tok_abc123',
  instance: {
    version: '1.25.0',
    api_version: 24,
    token_auth: true,
    demo_mode: false,
    max_upload_mb: 10,
    public_links: true,
    passkeys: false,
    spec_autofill: false,
    email_available: false,
    branding: { name: 'Garage', tagline: '', logo_url: null },
  },
  user: {
    id: 1,
    display_name: 'Marek',
    role: 'admin',
    role_id: 1,
    role_name: 'Administrator',
    role_builtin_key: 'admin',
    disabled: false,
    locale: 'en',
    date_format: 'YYYY-MM-DD',
    time_format: '24h',
    number_format: 'point',
    currency_code: 'EUR',
    currency_symbol: '€',
    distance_unit: 'km',
    volume_unit: 'l',
    torque_unit: 'nm',
    pressure_unit: 'bar',
    displacement_unit: 'cc',
    power_unit: 'kw',
    length_unit: 'mm',
    priority_display: 'both',
    card_tag_limit: 3,
    mfa_enabled: false,
    mfa_required: false,
    mfa_setup_required: false,
    email: '',
    permissions: ['vehicles.read', 'vehicles.write'],
    all_vehicles: true,
  },
};

function makeWrapper(fetchImpl: typeof globalThis.fetch) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    queryClient,
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider fetchImpl={fetchImpl}>{children}</AuthProvider>
      </QueryClientProvider>
    ),
  };
}

describe('AuthProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('starts in unconfigured state when no serverUrl is stored', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({ serverUrl: null, token: null });
    const fetchMock = jest.fn();
    const { wrapper } = makeWrapper(fetchMock);

    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unconfigured'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('boots into authenticated state when stored token validates via /auth/me', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({
      serverUrl: 'https://torq.example.com',
      token: 'tok_saved',
    });

    const fetchMock = jest.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/instance')) return Promise.resolve(jsonResponse(SAMPLE_SERVER_INFO));
      if (url.endsWith('/api/v1/auth/me')) return Promise.resolve(jsonResponse(SAMPLE_ME));
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { wrapper } = makeWrapper(fetchMock);
    const { result } = await renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user?.display_name).toBe('Marek');
    expect(result.current.serverInfo?.api_version).toBe(24);
  });

  it('clears token and sets sessionExpired on 401 auth.unauthenticated during bootstrap', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({
      serverUrl: 'https://torq.example.com',
      token: 'tok_expired',
    });

    const fetchMock = jest.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/instance')) return Promise.resolve(jsonResponse(SAMPLE_SERVER_INFO));
      if (url.endsWith('/api/v1/auth/me')) {
        return Promise.resolve(jsonResponse({ error: { code: 'auth.unauthenticated' } }, 401));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { wrapper } = makeWrapper(fetchMock);
    const { result } = await renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('signed_out'));
    expect(result.current.sessionExpired).toBe(true);
    expect(result.current.serverUrl).toBe('https://torq.example.com');
    expect(mockStorage.clearToken).toHaveBeenCalled();
  });

  it('handles MFA challenge during signIn and completes with completeMfa', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({
      serverUrl: 'https://torq.example.com',
      token: null,
    });

    const fetchMock = jest.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/instance')) return Promise.resolve(jsonResponse(SAMPLE_SERVER_INFO));
      if (url.endsWith('/api/v1/auth/login')) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: 'auth.mfa_required',
                params: {
                  challenge: 'chal_xyz',
                  methods: ['totp', 'recovery_code'],
                },
              },
            },
            401,
          ),
        );
      }
      if (url.endsWith('/api/v1/auth/mfa')) {
        return Promise.resolve(jsonResponse(SAMPLE_ME));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { wrapper } = makeWrapper(fetchMock);
    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('signed_out'));

    let signInRes: Awaited<ReturnType<typeof result.current.signIn>> | undefined;
    await act(async () => {
      signInRes = await result.current.signIn({ username: 'marek', password: 'secret' });
    });

    expect(signInRes).toEqual({
      status: 'mfa_required',
      challenge: 'chal_xyz',
      methods: ['totp', 'recovery_code'],
    });

    await act(async () => {
      await result.current.completeMfa({ challenge: 'chal_xyz', code: '123456' });
    });

    expect(result.current.status).toBe('authenticated');
    expect(mockStorage.saveToken).toHaveBeenCalledWith('tok_abc123');
  });

  it('transitions to mfa_setup_required when user.mfa_setup_required is true', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({
      serverUrl: 'https://torq.example.com',
      token: null,
    });

    const mfaSetupMe = {
      ...SAMPLE_ME,
      user: { ...SAMPLE_ME.user, mfa_setup_required: true },
    };

    const fetchMock = jest.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/instance')) return Promise.resolve(jsonResponse(SAMPLE_SERVER_INFO));
      if (url.endsWith('/api/v1/auth/login')) return Promise.resolve(jsonResponse(mfaSetupMe));
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { wrapper } = makeWrapper(fetchMock);
    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('signed_out'));

    await act(async () => {
      const res = await result.current.signIn({ username: 'marek', password: 'secret' });
      expect(res).toEqual({ status: 'mfa_setup_required' });
    });

    expect(result.current.status).toBe('mfa_setup_required');
  });

  it('signs out via /auth/logout, clears token and query cache, and keeps serverUrl', async () => {
    mockStorage.loadStoredSession.mockResolvedValue({
      serverUrl: 'https://torq.example.com',
      token: 'tok_saved',
    });

    const fetchMock = jest.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/api/v1/instance')) return Promise.resolve(jsonResponse(SAMPLE_SERVER_INFO));
      if (url.endsWith('/api/v1/auth/me')) return Promise.resolve(jsonResponse(SAMPLE_ME));
      if (url.endsWith('/api/v1/auth/logout')) return Promise.resolve(new Response(null, { status: 204 }));
      return Promise.resolve(jsonResponse({}, 404));
    });

    const { wrapper, queryClient } = makeWrapper(fetchMock);
    queryClient.setQueryData(['vehicles'], [{ id: 1 }]);

    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.status).toBe('signed_out');
    expect(result.current.serverUrl).toBe('https://torq.example.com');
    expect(mockStorage.clearToken).toHaveBeenCalled();
    expect(queryClient.getQueryData(['vehicles'])).toBeUndefined();
  });
});
