import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

import { INSPECTIONS_MIN_API_VERSION } from './helpers';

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

function useInspectionsAccess() {
  const { client, status, user, instance, serverInfo } = useAuth();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const enabled =
    status === 'authenticated' &&
    Boolean(client) &&
    apiVersion >= INSPECTIONS_MIN_API_VERSION &&
    canSeeArea(user, 'inspections.view');
  return { client, enabled };
}

export function useInspectionTypes(vehicleId: number) {
  const { client, enabled } = useInspectionsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.inspectionTypes(String(vehicleId)),
    enabled: enabled && Number.isFinite(vehicleId) && vehicleId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/inspection-types', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.inspection_types;
    },
  });
}

export function useInspections(vehicleId: number) {
  const { client, enabled } = useInspectionsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.inspections(String(vehicleId)),
    enabled: enabled && Number.isFinite(vehicleId) && vehicleId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/inspections', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.inspections;
    },
  });
}

export function useInspection(inspectionId: number) {
  const { client, enabled } = useInspectionsAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.inspection(String(inspectionId)),
    enabled: enabled && Number.isFinite(inspectionId) && inspectionId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/inspections/{id}', {
          params: { path: { id: inspectionId } },
        }),
      );
      return res.inspection;
    },
  });
}
