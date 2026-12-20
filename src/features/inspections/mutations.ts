import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { useAuth } from '@/auth';

import type { InspectionInput, InspectionTypeInput } from './helpers';

function invalidateInspections(
  queryClient: ReturnType<typeof useQueryClient>,
  vehicleId: number,
  inspectionId?: number,
) {
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({ queryKey: queryKeys.inspectionTypes(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.inspections(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reminders() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicles }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ];
  if (inspectionId !== undefined && Number.isFinite(inspectionId) && inspectionId > 0) {
    tasks.push(
      queryClient.invalidateQueries({ queryKey: queryKeys.inspection(String(inspectionId)) }),
    );
  }
  return Promise.all(tasks);
}

export function useSetInspectionTracking(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/vehicles/{id}/inspection-tracking', {
          params: { path: { id: vehicleId } },
          body: { enabled },
        }),
      );
      return res.vehicle;
    },
    onSuccess: async (vehicle) => {
      queryClient.setQueryData(queryKeys.vehicle(String(vehicleId)), vehicle);
      await invalidateInspections(queryClient, vehicleId);
    },
  });
}

export function useCreateInspectionType(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: InspectionTypeInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/vehicles/{id}/inspection-types', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
      return res.inspection_type;
    },
    onSuccess: async () => {
      await invalidateInspections(queryClient, vehicleId);
    },
  });
}

export function useUpdateInspectionType(vehicleId: number, typeId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: InspectionTypeInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/inspection-types/{id}', {
          params: { path: { id: typeId } },
          body,
        }),
      );
      return res.inspection_type;
    },
    onSuccess: async () => {
      await invalidateInspections(queryClient, vehicleId);
    },
  });
}

export function useDeleteInspectionType(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (typeId: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/inspection-types/{id}', {
          params: { path: { id: typeId } },
        }),
      );
    },
    onSuccess: async () => {
      await invalidateInspections(queryClient, vehicleId);
    },
  });
}

export function useCreateInspection(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: InspectionInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/vehicles/{id}/inspections', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
      return res.inspection;
    },
    onSuccess: async (inspection) => {
      queryClient.setQueryData(queryKeys.inspection(String(inspection.id)), inspection);
      await invalidateInspections(queryClient, vehicleId, inspection.id);
    },
  });
}

export function useReplaceInspection(vehicleId: number, inspectionId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: InspectionInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/inspections/{id}', {
          params: { path: { id: inspectionId } },
          body,
        }),
      );
      return res.inspection;
    },
    onSuccess: async (inspection) => {
      queryClient.setQueryData(queryKeys.inspection(String(inspection.id)), inspection);
      await invalidateInspections(queryClient, vehicleId, inspectionId);
    },
  });
}

export function useDeleteInspection(vehicleId: number, inspectionId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/inspections/{id}', {
          params: { path: { id: inspectionId } },
        }),
      );
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: queryKeys.inspection(String(inspectionId)) });
      await invalidateInspections(queryClient, vehicleId);
    },
  });
}

export function useCreateRepairFromDefect(vehicleId: number, inspectionId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (defectId: number) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/inspection-defects/{id}/repair', {
          params: { path: { id: defectId } },
        }),
      );
      return res;
    },
    onSuccess: async (res) => {
      queryClient.setQueryData(queryKeys.repair(String(res.repair.id)), res.repair);
      queryClient.setQueryData(queryKeys.inspection(String(res.inspection.id)), res.inspection);
      await Promise.all([
        invalidateInspections(queryClient, vehicleId, inspectionId),
        queryClient.invalidateQueries({ queryKey: queryKeys.repairs() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.repairs(String(vehicleId)) }),
      ]);
    },
  });
}

export function useDeleteInspectionAttachment(vehicleId: number, inspectionId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (attachmentId: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/attachments/{id}', {
          params: { path: { id: attachmentId } },
        }),
      );
    },
    onSuccess: async () => {
      await invalidateInspections(queryClient, vehicleId, inspectionId);
    },
  });
}
