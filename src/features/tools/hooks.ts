import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

import { TOOLS_MIN_API_VERSION } from './helpers';

function useTrackedFetch() {
  const { markOnline, markOffline } = useOffline();

  return useCallback(
    async <T,>(promise: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> => {
      try {
        const data = await unwrapApiCall(promise);
        markOnline();
        return data;
      } catch (err) {
        if (isApiError(err) && err.status === 0) {
          markOffline();
        }
        throw err;
      }
    },
    [markOnline, markOffline],
  );
}

function useToolsAccess() {
  const { client, status, user, instance, serverInfo } = useAuth();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const enabled =
    status === 'authenticated' &&
    Boolean(client) &&
    apiVersion >= TOOLS_MIN_API_VERSION &&
    canSeeArea(user, 'tools.view');
  return { client, enabled };
}

export function useToolStorage() {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolStorage,
    enabled,
    queryFn: async () => track(client!.GET('/tool-storage')),
  });
}

export function useToolLocation(locationId: number) {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolLocation(String(locationId)),
    enabled: enabled && Number.isFinite(locationId) && locationId > 0,
    queryFn: async () =>
      track(
        client!.GET('/tool-locations/{id}', {
          params: { path: { id: locationId } },
        }),
      ),
  });
}

export function useToolUnit(unitId: number) {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolUnit(String(unitId)),
    enabled: enabled && Number.isFinite(unitId) && unitId > 0,
    queryFn: async () =>
      track(
        client!.GET('/tool-units/{id}', {
          params: { path: { id: unitId } },
        }),
      ),
  });
}

export function useToolCompartment(compartmentId: number) {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolCompartment(String(compartmentId)),
    enabled: enabled && Number.isFinite(compartmentId) && compartmentId > 0,
    queryFn: async () =>
      track(
        client!.GET('/tool-compartments/{id}', {
          params: { path: { id: compartmentId } },
        }),
      ),
  });
}

export function useTools(
  params?: { q?: string; status?: string; stored?: 'false' },
  queryEnabled = true,
) {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();
  const trimmedQ = params?.q?.trim() || undefined;
  const statusFilter = params?.status || undefined;
  const storedFilter = params?.stored;

  return useQuery({
    queryKey: queryKeys.toolsList({
      q: trimmedQ,
      status: statusFilter,
      stored: storedFilter,
    }),
    enabled: enabled && queryEnabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/tools', {
          params: {
            query: {
              ...(trimmedQ ? { q: trimmedQ } : {}),
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(storedFilter ? { stored: storedFilter } : {}),
            },
          },
        }),
      );
      return res.tools;
    },
  });
}

export function useTool(toolId: number) {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolDetail(String(toolId)),
    enabled: enabled && Number.isFinite(toolId) && toolId > 0,
    queryFn: async () =>
      track(
        client!.GET('/tools/{id}', {
          params: { path: { id: toolId } },
        }),
      ),
  });
}

export function useToolCategories() {
  const { client, enabled } = useToolsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.toolCategories,
    enabled,
    queryFn: async () => {
      const res = await track(client!.GET('/tool-categories'));
      return res.categories;
    },
  });
}
