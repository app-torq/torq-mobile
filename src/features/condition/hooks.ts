import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

import { CONDITION_REPORTS_MIN_API_VERSION } from './helpers';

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

function useConditionAccess() {
  const { client, status, user, instance, serverInfo } = useAuth();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const enabled =
    status === 'authenticated' &&
    Boolean(client) &&
    apiVersion >= CONDITION_REPORTS_MIN_API_VERSION &&
    canSeeArea(user, 'condition_reports.view');
  return { client, enabled };
}

export function useConditionReports(vehicleId: number) {
  const { client, enabled } = useConditionAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.conditionReports(String(vehicleId)),
    enabled: enabled && Number.isFinite(vehicleId) && vehicleId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/condition-reports', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.condition_reports;
    },
  });
}

export function useConditionReport(reportId: number) {
  const { client, enabled } = useConditionAccess();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.conditionReport(String(reportId)),
    enabled: enabled && Number.isFinite(reportId) && reportId > 0,
    queryFn: async () => {
      const res = await track(
        client!.GET('/condition-reports/{id}', {
          params: { path: { id: reportId } },
        }),
      );
      return res.condition_report;
    },
  });
}
