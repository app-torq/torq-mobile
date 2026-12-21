import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { createTorqClient, type TorqClient, unwrapApiCall } from '@/api/client';
import { getAppUserAgent, getDeviceName } from '@/api/deviceInfo';
import { isApiError } from '@/api/errors';
import type { components } from '@/api/schema';
import i18n, { isSupportedLanguage } from '@/i18n';

import { getPasskey } from '../../modules/torq-passkeys/src';
import { type ProbeFailureReason, probeServer, type ServerInfo } from './instanceProbe';
import { QR_PAIRING_MIN_API_VERSION } from './passkeySupport';
import { clearToken, loadStoredSession, saveServerUrl, saveToken } from './storage';

export class DeviceLinkServerError extends Error {
  readonly reason: ProbeFailureReason | 'pairing_unsupported';

  constructor(reason: ProbeFailureReason | 'pairing_unsupported') {
    super(reason);
    this.name = 'DeviceLinkServerError';
    this.reason = reason;
  }
}

export type User = components['schemas']['User'];
export type InstanceInfo = components['schemas']['InstanceInfo'];

export type AuthStatus =
  | 'loading'
  | 'unconfigured'
  | 'signed_out'
  | 'mfa_setup_required'
  | 'authenticated';

export type SignInResult =
  | { status: 'authenticated' }
  | { status: 'mfa_setup_required' }
  | { status: 'mfa_required'; challenge: string; methods: string[] };

export interface AuthContextValue {
  status: AuthStatus;
  serverUrl: string | null;
  token: string | null;
  serverInfo: ServerInfo | null;
  instance: InstanceInfo | null;
  user: User | null;
  client: TorqClient | null;
  sessionExpired: boolean;
  userAgent: string;
  connectServer: (serverUrl: string, info: ServerInfo) => Promise<void>;
  changeServer: () => Promise<void>;
  signIn: (credentials: { username: string; password: string }) => Promise<SignInResult>;
  signInWithPasskey: () => Promise<'authenticated' | 'mfa_setup_required'>;
  signInWithDeviceLink: (params: {
    serverUrl: string;
    code: string;
  }) => Promise<'authenticated' | 'mfa_setup_required'>;
  completeMfa: (params: {
    challenge: string;
    code?: string;
    recoveryCode?: string;
  }) => Promise<'authenticated' | 'mfa_setup_required'>;
  completeMfaWithPasskey: (challenge: string) => Promise<'authenticated' | 'mfa_setup_required'>;
  completeSetup: (params: {
    username: string;
    password: string;
    displayName: string;
    locale: string;
  }) => Promise<void>;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: React.ReactNode;
  fetchImpl?: typeof globalThis.fetch;
}

export function AuthProvider({ children, fetchImpl }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const userAgent = useMemo(() => getAppUserAgent(), []);

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [instance, setInstance] = useState<InstanceInfo | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionExpired(true);
    setStatus('signed_out');
    queryClient.clear();
    void clearToken();
  }, [queryClient]);

  const handleMfaSetupRequired = useCallback(() => {
    setStatus('mfa_setup_required');
  }, []);

  const client = useMemo<TorqClient | null>(() => {
    if (!serverUrl) return null;
    const currentToken = token;
    return createTorqClient({
      baseUrl: serverUrl,
      getToken: () => currentToken,
      getLanguage: () => i18n.language,
      userAgent,
      onUnauthorized: currentToken ? handleUnauthorized : undefined,
      onMfaSetupRequired: handleMfaSetupRequired,
      fetch: fetchImpl,
    });
  }, [serverUrl, token, userAgent, handleUnauthorized, handleMfaSetupRequired, fetchImpl]);

  useEffect(() => {
    if (user?.locale && isSupportedLanguage(user.locale) && i18n.language !== user.locale) {
      void i18n.changeLanguage(user.locale);
    }
  }, [user?.locale]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const stored = await loadStoredSession();
      if (cancelled) return;

      if (!stored.serverUrl) {
        setStatus('unconfigured');
        return;
      }

      setServerUrl(stored.serverUrl);
      setToken(stored.token);

      // Re-read /instance on every app start (best effort when offline).
      const probe = await probeServer(stored.serverUrl, {
        userAgent,
        fetch: fetchImpl,
      });
      if (cancelled) return;
      if (probe.ok) {
        setServerInfo(probe.info);
      }

      if (!stored.token) {
        setStatus('signed_out');
        return;
      }

      const bootClient = createTorqClient({
        baseUrl: stored.serverUrl,
        getToken: () => stored.token,
        getLanguage: () => i18n.language,
        userAgent,
        fetch: fetchImpl,
      });

      try {
        const me = await unwrapApiCall(bootClient.GET('/auth/me'));
        if (cancelled) return;
        setUser(me.user);
        setInstance(me.instance);
        if (me.user.mfa_setup_required) {
          setStatus('mfa_setup_required');
        } else {
          setStatus('authenticated');
        }
      } catch (err) {
        if (cancelled) return;
        if (isApiError(err)) {
          if (err.status === 401 && err.code === 'auth.unauthenticated') {
            setToken(null);
            await clearToken();
            queryClient.clear();
            setSessionExpired(true);
            setStatus('signed_out');
            return;
          }
          if (err.status === 403 && err.code === 'auth.mfa_setup_required') {
            setStatus('mfa_setup_required');
            return;
          }
        }
        // Network error or transient server error with a stored token:
        // allow entering the app so persisted offline cache stays readable.
        setStatus('authenticated');
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [userAgent, fetchImpl, queryClient]);

  const connectServer = useCallback(async (url: string, info: ServerInfo) => {
    await saveServerUrl(url);
    setServerUrl(url);
    setServerInfo(info);
    setSessionExpired(false);
    setStatus('signed_out');
  }, []);

  const changeServer = useCallback(async () => {
    setToken(null);
    await clearToken();
    queryClient.clear();
    setUser(null);
    setInstance(null);
    setServerInfo(null);
    setSessionExpired(false);
    setStatus('unconfigured');
  }, [queryClient]);

  const applyAuthSuccess = useCallback(
    async (me: components['schemas']['MeResponse']): Promise<'authenticated' | 'mfa_setup_required'> => {
      if (me.token) {
        setToken(me.token);
        await saveToken(me.token);
      }
      setUser(me.user);
      setInstance(me.instance);
      setSessionExpired(false);
      if (me.user.mfa_setup_required) {
        setStatus('mfa_setup_required');
        return 'mfa_setup_required';
      }
      setStatus('authenticated');
      return 'authenticated';
    },
    [],
  );

  const signIn = useCallback(
    async (credentials: { username: string; password: string }): Promise<SignInResult> => {
      if (!client) {
        throw new Error('Server not configured');
      }

      try {
        const me = await unwrapApiCall(
          client.POST('/auth/login', {
            body: {
              username: credentials.username,
              password: credentials.password,
              token: true,
              device_name: getDeviceName(),
            },
          }),
        );
        const nextStatus = await applyAuthSuccess(me);
        return { status: nextStatus };
      } catch (err) {
        if (isApiError(err) && err.code === 'auth.mfa_required') {
          const challenge = typeof err.params.challenge === 'string' ? err.params.challenge : '';
          const methods = err.listParams.methods ?? ['totp', 'recovery_code'];
          return { status: 'mfa_required', challenge, methods };
        }
        throw err;
      }
    },
    [client, applyAuthSuccess],
  );

  const signInWithPasskey = useCallback(async (): Promise<'authenticated' | 'mfa_setup_required'> => {
    if (!client) {
      throw new Error('Server not configured');
    }

    const start = await unwrapApiCall(client.POST('/auth/passkey/options'));
    const credential = await getPasskey(start.options);
    const me = await unwrapApiCall(
      client.POST('/auth/passkey', {
        body: {
          session: start.session,
          credential,
          token: true,
          device_name: getDeviceName(),
        },
      }),
    );
    return applyAuthSuccess(me);
  }, [client, applyAuthSuccess]);

  const signInWithDeviceLink = useCallback(
    async (params: {
      serverUrl: string;
      code: string;
    }): Promise<'authenticated' | 'mfa_setup_required'> => {
      const probe = await probeServer(params.serverUrl, {
        userAgent,
        fetch: fetchImpl,
      });
      if (!probe.ok) {
        throw new DeviceLinkServerError(probe.reason);
      }
      if (probe.info.api_version < QR_PAIRING_MIN_API_VERSION) {
        throw new DeviceLinkServerError('pairing_unsupported');
      }

      const pairClient = createTorqClient({
        baseUrl: probe.serverUrl,
        getToken: () => null,
        getLanguage: () => i18n.language,
        userAgent,
        fetch: fetchImpl,
      });
      const me = await unwrapApiCall(
        pairClient.POST('/auth/device-link/claim', {
          body: {
            code: params.code,
            device_name: getDeviceName(),
          },
        }),
      );

      await saveServerUrl(probe.serverUrl);
      setServerUrl(probe.serverUrl);
      setServerInfo(probe.info);
      return applyAuthSuccess(me);
    },
    [userAgent, fetchImpl, applyAuthSuccess],
  );

  const completeMfa = useCallback(
    async (params: {
      challenge: string;
      code?: string;
      recoveryCode?: string;
    }): Promise<'authenticated' | 'mfa_setup_required'> => {
      if (!client) {
        throw new Error('Server not configured');
      }

      const body = params.recoveryCode
        ? { challenge: params.challenge, recovery_code: params.recoveryCode }
        : { challenge: params.challenge, code: params.code ?? '' };

      const me = await unwrapApiCall(client.POST('/auth/mfa', { body }));
      return applyAuthSuccess(me);
    },
    [client, applyAuthSuccess],
  );

  const completeMfaWithPasskey = useCallback(
    async (challenge: string): Promise<'authenticated' | 'mfa_setup_required'> => {
      if (!client) {
        throw new Error('Server not configured');
      }

      const start = await unwrapApiCall(
        client.POST('/auth/mfa/passkey-options', {
          body: { challenge },
        }),
      );
      const credential = await getPasskey(start.options);
      const me = await unwrapApiCall(
        client.POST('/auth/mfa', {
          body: {
            challenge,
            passkey: credential,
          },
        }),
      );
      return applyAuthSuccess(me);
    },
    [client, applyAuthSuccess],
  );

  const completeSetup = useCallback(
    async (params: {
      username: string;
      password: string;
      displayName: string;
      locale: string;
    }): Promise<void> => {
      if (!client) {
        throw new Error('Server not configured');
      }

      const me = await unwrapApiCall(
        client.POST('/setup', {
          body: {
            username: params.username,
            password: params.password,
            display_name: params.displayName,
            locale: params.locale,
            token: true,
            device_name: getDeviceName(),
          },
        }),
      );
      await applyAuthSuccess(me);
      if (serverInfo) {
        setServerInfo({ ...serverInfo, setup_required: false });
      }
    },
    [client, applyAuthSuccess, serverInfo],
  );

  const refreshSession = useCallback(async () => {
    if (!client) return;
    const me = await unwrapApiCall(client.GET('/auth/me'));
    setUser(me.user);
    setInstance(me.instance);
    if (me.user.mfa_setup_required) {
      setStatus('mfa_setup_required');
    } else {
      setStatus('authenticated');
    }
  }, [client]);

  const signOut = useCallback(async () => {
    if (client && token) {
      try {
        await client.POST('/auth/logout');
      } catch {
        // Best-effort server logout; always clear local session.
      }
    }
    setToken(null);
    await clearToken();
    queryClient.clear();
    setUser(null);
    setInstance(null);
    setSessionExpired(false);
    setStatus('signed_out');
  }, [client, token, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      serverUrl,
      token,
      serverInfo,
      instance,
      user,
      client,
      sessionExpired,
      userAgent,
      connectServer,
      changeServer,
      signIn,
      signInWithPasskey,
      signInWithDeviceLink,
      completeMfa,
      completeMfaWithPasskey,
      completeSetup,
      refreshSession,
      signOut,
      setUser,
    }),
    [
      status,
      serverUrl,
      token,
      serverInfo,
      instance,
      user,
      client,
      sessionExpired,
      userAgent,
      connectServer,
      changeServer,
      signIn,
      signInWithPasskey,
      signInWithDeviceLink,
      completeMfa,
      completeMfaWithPasskey,
      completeSetup,
      refreshSession,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
