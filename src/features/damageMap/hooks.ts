import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

import { DAMAGE_MAP_MIN_API_VERSION } from './helpers';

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

export function useDamageMapAccess() {
  const { client, status, user, instance, serverInfo } = useAuth();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const supported = apiVersion >= DAMAGE_MAP_MIN_API_VERSION;
  const canView = canSeeArea(user, 'condition_reports.view');
  const enabled = status === 'authenticated' && Boolean(client) && supported && canView;
  return { client, enabled, supported, canView, apiVersion };
}

export function useDamageMarks(vehicleId: number) {
  const { client, enabled } = useDamageMapAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.damageMarks(String(vehicleId)),
    enabled: enabled && Number.isFinite(vehicleId) && vehicleId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/damage-marks', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.items;
    },
  });
}

export function useDamageMark(markId: number | null) {
  const { client, enabled } = useDamageMapAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.damageMark(String(markId ?? 0)),
    enabled: enabled && markId !== null && Number.isFinite(markId) && markId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/damage-marks/{id}', {
          params: { path: { id: markId! } },
        }),
      );
      return res.damage_mark;
    },
  });
}

export function useConditionFindings(vehicleId: number) {
  const { client, enabled } = useDamageMapAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.conditionFindings(String(vehicleId)),
    enabled: enabled && Number.isFinite(vehicleId) && vehicleId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/condition-findings', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.items;
    },
  });
}
