import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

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

export function useDashboard() {
  const { client, status } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.dashboard,
    enabled: status === 'authenticated' && Boolean(client),
    queryFn: () => track(client!.GET('/dashboard')),
  });
}

export function useVehicles() {
  const { client, status } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.vehicles,
    enabled: status === 'authenticated' && Boolean(client),
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles', { params: { query: { archived: 'all' } } }),
      );
      return res.items;
    },
  });
}

export function useVehicle(vehicleId: number) {
  const { client, status } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.vehicle(String(vehicleId)),
    enabled: status === 'authenticated' && Boolean(client) && Number.isFinite(vehicleId),
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}', { params: { path: { id: vehicleId } } }),
      );
      return res.vehicle;
    },
  });
}

export function useVehicleSpecs(vehicleId: number) {
  const { client, status } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.vehicleSpecs(String(vehicleId)),
    enabled: status === 'authenticated' && Boolean(client) && Number.isFinite(vehicleId),
    queryFn: () =>
      track(client!.GET('/vehicles/{id}/specs', { params: { path: { id: vehicleId } } })),
  });
}

export function useHandoverDocuments(vehicleId: number, enabled = true) {
  const { client, status, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.handoverDocuments(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 40 &&
      enabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/handover/documents', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.documents;
    },
  });
}

export function useServiceCategories() {
  const { client, status } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.serviceCategories,
    enabled: status === 'authenticated' && Boolean(client),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await track(
        client!.GET('/service-categories', {
          params: { query: { include_archived: 'true' } },
        }),
      );
      return res.items;
    },
  });
}

export function useServiceItemDefaults(vehicleId: number, excludeServiceLogId?: number) {
  const { client, status, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.serviceItemDefaults(String(vehicleId), excludeServiceLogId),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 25,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/service-item-defaults', {
          params: {
            path: { id: vehicleId },
            ...(excludeServiceLogId !== undefined
              ? { query: { exclude_service_log_id: excludeServiceLogId } }
              : {}),
          },
        }),
      );
      return res.items;
    },
  });
}

export function useServicePlan(vehicleId: number, enabled = true) {
  const { client, status, user } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.servicePlan(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      canSeeArea(user, 'reminders.view') &&
      enabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/service-plan', {
          params: { path: { id: vehicleId } },
        }),
      );
      return res.plan.items;
    },
  });
}

export function useServiceLogs(vehicleId?: number) {
  const { client, status, user } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.serviceLogs(vehicleId ? String(vehicleId) : undefined),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      canSeeArea(user, 'service_logs.view'),
    queryFn: () =>
      track(
        client!.GET('/service-logs', {
          params: { query: { vehicle_id: vehicleId, limit: 100 } },
        }),
      ),
  });
}

export function useServiceLog(id: number) {
  const { client, status, user } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.serviceLog(String(id)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(id) &&
      canSeeArea(user, 'service_logs.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/service-logs/{id}', { params: { path: { id } } }),
      );
      return res.service_log;
    },
  });
}

export type RepairStatusFilter =
  | 'all'
  | 'planned'
  | 'in_progress'
  | 'waiting_on_parts'
  | 'completed';

export function useRepairs(options?: { vehicleId?: number; status?: RepairStatusFilter }) {
  const { client, status: authStatus, user } = useAuth();
  const track = useTrackedFetch();
  const statusFilter =
    options?.status && options.status !== 'all' ? [options.status] : undefined;

  return useQuery({
    queryKey: [
      ...queryKeys.repairs(options?.vehicleId ? String(options.vehicleId) : undefined),
      options?.status ?? 'all',
    ] as const,
    enabled:
      authStatus === 'authenticated' &&
      Boolean(client) &&
      canSeeArea(user, 'repairs.view'),
    queryFn: () =>
      track(
        client!.GET('/repairs', {
          params: {
            query: {
              vehicle_id: options?.vehicleId,
              status: statusFilter,
              limit: 100,
            },
          },
        }),
      ),
  });
}

export function useRepair(id: number) {
  const { client, status, user } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.repair(String(id)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(id) &&
      canSeeArea(user, 'repairs.view'),
    queryFn: async () => {
      const res = await track(client!.GET('/repairs/{id}', { params: { path: { id } } }));
      return res.repair;
    },
  });
}

export function useReminders(vehicleId?: number) {
  const { client, status, user } = useAuth();
  const track = useTrackedFetch();

  return useQuery({
    queryKey: queryKeys.reminders(vehicleId ? String(vehicleId) : undefined),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      canSeeArea(user, 'reminders.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/reminders', {
          params: { query: { vehicle_id: vehicleId, include_paused: 'true' } },
        }),
      );
      return res.items;
    },
  });
}


export function useTyreSets(vehicleId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.tyreSets(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 27 &&
      canSeeArea(user, 'tyres.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/tyre-sets', { params: { path: { id: vehicleId } } }),
      );
      return res.items;
    },
  });
}

export function useTyreSet(tyreSetId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.tyreSet(String(tyreSetId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(tyreSetId) &&
      apiVersion >= 27 &&
      canSeeArea(user, 'tyres.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/tyre-sets/{id}', { params: { path: { id: tyreSetId } } }),
      );
      return res.tyre_set;
    },
  });
}

export function useTyreSwaps(vehicleId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.tyreSwaps(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 27 &&
      canSeeArea(user, 'tyres.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/tyre-swaps', { params: { path: { id: vehicleId } } }),
      );
      return res.items;
    },
  });
}

export function useTyreSpareWheel(vehicleId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.tyreSpareWheel(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 38 &&
      canSeeArea(user, 'tyres.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/vehicles/{id}/spare-wheel', { params: { path: { id: vehicleId } } }),
      );
      return res.spare_wheel ?? null;
    },
  });
}

export function useTyreTread(tyreSetId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.tyreTread(String(tyreSetId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(tyreSetId) &&
      apiVersion >= 27 &&
      canSeeArea(user, 'tyres.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/tyre-sets/{id}/tread', { params: { path: { id: tyreSetId } } }),
      );
      return res.items;
    },
  });
}

export function useVehicleFillUps(vehicleId: number, options?: { enabled?: boolean }) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.fillUps(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 35 &&
      canSeeArea(user, 'fuel.view') &&
      (options?.enabled ?? true),
    queryFn: () =>
      track(
        client!.GET('/vehicles/{id}/fill-ups', {
          params: { path: { id: vehicleId } },
        }),
      ),
  });
}

export function useFillUp(fillUpId: number, options?: { enabled?: boolean }) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.fillUp(String(fillUpId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(fillUpId) &&
      apiVersion >= 35 &&
      canSeeArea(user, 'fuel.view') &&
      (options?.enabled ?? true),
    queryFn: async () => {
      const res = await track(
        client!.GET('/fill-ups/{id}', {
          params: { path: { id: fillUpId } },
        }),
      );
      return res.fill_up;
    },
  });
}

export function useVehicleAccessories(vehicleId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.vehicleAccessories(String(vehicleId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(vehicleId) &&
      apiVersion >= 15 &&
      canSeeArea(user, 'accessories.view'),
    queryFn: () =>
      track(
        client!.GET('/vehicles/{id}/accessories', {
          params: { path: { id: vehicleId } },
        }),
      ),
  });
}

export function useAllAccessories(vehicleId?: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.allAccessories(vehicleId ? String(vehicleId) : undefined),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= 29 &&
      canSeeArea(user, 'accessories.view'),
    queryFn: () =>
      track(
        client!.GET('/accessories', {
          params: { query: { vehicle_id: vehicleId } },
        }),
      ),
  });
}

export function useAccessory(id: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.accessory(String(id)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(id) &&
      apiVersion >= 15 &&
      canSeeArea(user, 'accessories.view'),
    queryFn: async () => {
      const res = await track(
        client!.GET('/accessories/{id}', { params: { path: { id } } }),
      );
      return res.accessory;
    },
  });
}

export function useGarageSearch(
  query: string,
  kinds?: string,
  vehicleId?: number,
  enabled = true,
) {
  const { client, status, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const trimmed = query.trim();

  return useQuery({
    queryKey: queryKeys.search(trimmed, kinds, vehicleId ? String(vehicleId) : undefined),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= 24 &&
      trimmed.length >= 2 &&
      trimmed.length <= 200 &&
      enabled,
    queryFn: () =>
      track(
        client!.GET('/search', {
          params: {
            query: {
              q: trimmed,
              ...(kinds ? { kinds } : {}),
              ...(vehicleId ? { vehicle_id: vehicleId } : {}),
            },
          },
        }),
      ),
  });
}
