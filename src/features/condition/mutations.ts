import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { useAuth } from '@/auth';

import type {
  AttachmentPhase,
  ConditionFindingInput,
  ConditionReportInput,
} from './helpers';

function invalidateCondition(
  queryClient: ReturnType<typeof useQueryClient>,
  vehicleId: number,
  reportId?: number,
) {
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({ queryKey: queryKeys.conditionReports(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.conditionFindings(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.damageMarks(String(vehicleId)) }),
  ];
  if (reportId !== undefined && Number.isFinite(reportId) && reportId > 0) {
    tasks.push(
      queryClient.invalidateQueries({ queryKey: queryKeys.conditionReport(String(reportId)) }),
    );
  }
  return Promise.all(tasks);
}

function invalidateOdometerDependents(
  queryClient: ReturnType<typeof useQueryClient>,
  vehicleId: number,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.vehicles }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
  ]);
}

export function useCreateConditionReport(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ConditionReportInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/vehicles/{id}/condition-reports', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
      return res.condition_report;
    },
    onSuccess: async (report) => {
      queryClient.setQueryData(queryKeys.conditionReport(String(report.id)), report);
      await Promise.all([
        invalidateCondition(queryClient, vehicleId, report.id),
        invalidateOdometerDependents(queryClient, vehicleId),
      ]);
    },
  });
}

export function useReplaceConditionReport(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ConditionReportInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/condition-reports/{id}', {
          params: { path: { id: reportId } },
          body,
        }),
      );
      return res.condition_report;
    },
    onSuccess: async (report) => {
      queryClient.setQueryData(queryKeys.conditionReport(String(report.id)), report);
      await Promise.all([
        invalidateCondition(queryClient, vehicleId, reportId),
        invalidateOdometerDependents(queryClient, vehicleId),
      ]);
    },
  });
}

export function useDeleteConditionReport(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/condition-reports/{id}', {
          params: { path: { id: reportId } },
        }),
      );
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: queryKeys.conditionReport(String(reportId)) });
      await Promise.all([
        invalidateCondition(queryClient, vehicleId),
        invalidateOdometerDependents(queryClient, vehicleId),
      ]);
    },
  });
}

export function useCreateConditionFinding(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { area: string; body: ConditionFindingInput }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/condition-reports/{id}/areas/{area}/findings', {
          params: { path: { id: reportId, area: input.area } },
          body: input.body,
        }),
      );
      return res.finding;
    },
    onSuccess: async () => {
      await invalidateCondition(queryClient, vehicleId, reportId);
    },
  });
}

export function useUpdateConditionFinding(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { findingId: number; body: ConditionFindingInput }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/condition-findings/{id}', {
          params: { path: { id: input.findingId } },
          body: input.body,
        }),
      );
      return res.finding;
    },
    onSuccess: async () => {
      await invalidateCondition(queryClient, vehicleId, reportId);
    },
  });
}

export function useDeleteConditionFinding(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (findingId: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/condition-findings/{id}', {
          params: { path: { id: findingId } },
        }),
      );
    },
    onSuccess: async () => {
      await invalidateCondition(queryClient, vehicleId, reportId);
    },
  });
}

export function useCreateRepairFromFinding(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (findingId: number) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/condition-findings/{id}/repair', {
          params: { path: { id: findingId } },
        }),
      );
      return res;
    },
    onSuccess: async (res) => {
      queryClient.setQueryData(queryKeys.repair(String(res.repair.id)), res.repair);
      await Promise.all([
        invalidateCondition(queryClient, vehicleId, reportId),
        queryClient.invalidateQueries({ queryKey: queryKeys.repairs() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.repairs(String(vehicleId)) }),
      ]);
    },
  });
}

export function usePatchAttachmentPhase(vehicleId: number, reportId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { attachmentId: number; phase: AttachmentPhase }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PATCH('/attachments/{id}', {
          params: { path: { id: input.attachmentId } },
          body: { phase: input.phase },
        }),
      );
      return res.attachment;
    },
    onSuccess: async () => {
      await invalidateCondition(queryClient, vehicleId, reportId);
    },
  });
}

export function useDeleteConditionAttachment(vehicleId: number, reportId: number) {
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
      await invalidateCondition(queryClient, vehicleId, reportId);
    },
  });
}
