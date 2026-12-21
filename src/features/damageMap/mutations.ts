import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { useAuth } from '@/auth';

import type { DamageMark, DamageMarkInput } from './helpers';

function invalidateDamageMarks(
  queryClient: ReturnType<typeof useQueryClient>,
  vehicleId: number,
  markId?: number,
) {
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({ queryKey: queryKeys.damageMarks(String(vehicleId)) }),
  ];
  if (markId !== undefined && Number.isFinite(markId) && markId > 0) {
    tasks.push(
      queryClient.invalidateQueries({ queryKey: queryKeys.damageMark(String(markId)) }),
    );
  }
  return Promise.all(tasks);
}

export function useCreateDamageMark(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: DamageMarkInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/vehicles/{id}/damage-marks', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
      return res.damage_mark;
    },
    onSuccess: async (mark) => {
      queryClient.setQueryData(queryKeys.damageMark(String(mark.id)), mark);
      queryClient.setQueryData<DamageMark[]>(
        queryKeys.damageMarks(String(vehicleId)),
        (prev) => (prev ? [mark, ...prev.filter((m) => m.id !== mark.id)] : [mark]),
      );
      await invalidateDamageMarks(queryClient, vehicleId, mark.id);
    },
  });
}

export function useReplaceDamageMark(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { markId: number; body: DamageMarkInput }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/damage-marks/{id}', {
          params: { path: { id: input.markId } },
          body: input.body,
        }),
      );
      return res.damage_mark;
    },
    onSuccess: async (mark) => {
      queryClient.setQueryData(queryKeys.damageMark(String(mark.id)), mark);
      queryClient.setQueryData<DamageMark[]>(
        queryKeys.damageMarks(String(vehicleId)),
        (prev) => (prev ? prev.map((m) => (m.id === mark.id ? mark : m)) : [mark]),
      );
      await invalidateDamageMarks(queryClient, vehicleId, mark.id);
    },
  });
}

export function useDeleteDamageMark(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (markId: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/damage-marks/{id}', {
          params: { path: { id: markId } },
        }),
      );
      return markId;
    },
    onSuccess: async (markId) => {
      queryClient.removeQueries({ queryKey: queryKeys.damageMark(String(markId)) });
      queryClient.setQueryData<DamageMark[]>(
        queryKeys.damageMarks(String(vehicleId)),
        (prev) => (prev ? prev.filter((m) => m.id !== markId) : prev),
      );
      await invalidateDamageMarks(queryClient, vehicleId);
    },
  });
}

export function useDeleteDamageMarkAttachment(vehicleId: number, markId: number) {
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
      await invalidateDamageMarks(queryClient, vehicleId, markId);
    },
  });
}
