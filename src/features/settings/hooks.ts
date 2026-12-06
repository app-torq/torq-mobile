import { useMutation, useQuery } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import type { operations } from '@/api/schema';
import { useAuth } from '@/auth';
import i18n from '@/i18n';

export type PreferencesPatch = NonNullable<
  operations['updatePreferences']['requestBody']
>['content']['application/json'];

export function useUpdatePreferences() {
  const { client, setUser } = useAuth();

  return useMutation({
    mutationFn: async (body: PreferencesPatch) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(client.PATCH('/me/preferences', { body }));
    },
    onSuccess: (res) => {
      setUser(res.user);
      if (res.user.locale === 'de' || res.user.locale === 'en') {
        void i18n.changeLanguage(res.user.locale);
      }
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
