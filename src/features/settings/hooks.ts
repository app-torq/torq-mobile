import { useMutation, useQuery } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import type { components, operations } from '@/api/schema';
import { useAuth } from '@/auth';
import i18n, { isSupportedLanguage } from '@/i18n';

export type PreferencesPatch = NonNullable<
  operations['updatePreferences']['requestBody']
>['content']['application/json'];

export type ChangePasswordInput = NonNullable<
  operations['changePassword']['requestBody']
>['content']['application/json'];

/**
 * Returns true when the signed-in account can change its local password in-app.
 * Hidden for OIDC-only accounts (`has_password === false`) and on demo servers.
 */
export function canChangePassword(
  user: Pick<components['schemas']['User'], 'has_password'> | null | undefined,
  isDemo: boolean,
): boolean {
  if (!user || isDemo) return false;
  return user.has_password !== false;
}

export function useUpdatePreferences() {
  const { client, setUser } = useAuth();

  return useMutation({
    mutationFn: async (body: PreferencesPatch) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(client.PATCH('/me/preferences', { body }));
    },
    onSuccess: (res) => {
      setUser(res.user);
      if (isSupportedLanguage(res.user.locale)) {
        void i18n.changeLanguage(res.user.locale);
      }
    },
  });
}

export function useChangePassword() {
  const { client } = useAuth();

  return useMutation({
    mutationFn: async (body: ChangePasswordInput) => {
      if (!client) throw new Error('Not connected');
      await unwrapApiCall(client.POST('/auth/password', { body }));
    },
  });
}

export function useCatalogMeta() {
  const { client, status } = useAuth();

  return useQuery({
    queryKey: queryKeys.catalogMeta,
    enabled: status === 'authenticated' && Boolean(client),
    staleTime: 10 * 60_000,
    queryFn: () => unwrapApiCall(client!.GET('/catalog/meta')),
  });
}
