import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { useAuth } from '@/auth';

type ToolInput = components['schemas']['ToolInput'];
type ToolLocationInput = components['schemas']['ToolLocationInput'];
type ToolLocationPatch = components['schemas']['ToolLocationPatch'];
type ToolUnitInput = components['schemas']['ToolUnitInput'];
type ToolUnitPatch = components['schemas']['ToolUnitPatch'];
type ToolCompartmentInput = components['schemas']['ToolCompartmentInput'];
type ToolCompartmentPatch = components['schemas']['ToolCompartmentPatch'];

function invalidateAllTools(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ['tools'] });
}

export function useCreateTool() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ToolInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(client.POST('/tools', { body }));
      return res.tool;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useReplaceTool() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: number; body: ToolInput }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/tools/{id}', {
          params: { path: { id: input.id } },
          body: input.body,
        }),
      );
      return res.tool;
    },
    onSuccess: async () => {
      await Promise.all([
        invalidateAllTools(queryClient),
        queryClient.invalidateQueries({ queryKey: ['repairs', 'detail'] }),
      ]);
    },
  });
}

export function useDeleteTool() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/tools/{id}', {
          params: { path: { id } },
        }),
      );
      return id;
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: queryKeys.toolDetail(String(id)) });
      await Promise.all([
        invalidateAllTools(queryClient),
        queryClient.invalidateQueries({ queryKey: ['repairs', 'detail'] }),
      ]);
    },
  });
}

export function useCreateToolLocation() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ToolLocationInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(client.POST('/tool-locations', { body }));
      return res.location;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useUpdateToolLocation() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: number; body: ToolLocationPatch }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PATCH('/tool-locations/{id}', {
          params: { path: { id: input.id } },
          body: input.body,
        }),
      );
      return res.location;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useDeleteToolLocation() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/tool-locations/{id}', {
          params: { path: { id } },
        }),
      );
      return id;
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: queryKeys.toolLocation(String(id)) });
      await invalidateAllTools(queryClient);
    },
  });
}

export function useReorderToolLocations() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(client.PUT('/tool-locations/order', { body: { ids } }));
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useCreateToolUnit() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ToolUnitInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(client.POST('/tool-units', { body }));
      return res.unit;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useUpdateToolUnit() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: number; body: ToolUnitPatch }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PATCH('/tool-units/{id}', {
          params: { path: { id: input.id } },
          body: input.body,
        }),
      );
      return res.unit;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useDeleteToolUnit() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/tool-units/{id}', {
          params: { path: { id } },
        }),
      );
      return id;
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: queryKeys.toolUnit(String(id)) });
      await invalidateAllTools(queryClient);
    },
  });
}

export function useReorderToolUnits(locationId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.PUT('/tool-locations/{id}/units/order', {
          params: { path: { id: locationId } },
          body: { ids },
        }),
      );
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useCreateToolCompartment() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: ToolCompartmentInput) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(client.POST('/tool-compartments', { body }));
      return res.compartment;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useUpdateToolCompartment() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: number; body: ToolCompartmentPatch }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PATCH('/tool-compartments/{id}', {
          params: { path: { id: input.id } },
          body: input.body,
        }),
      );
      return res.compartment;
    },
    onSuccess: async () => {
      await invalidateAllTools(queryClient);
    },
  });
}

export function useDeleteToolCompartment() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/tool-compartments/{id}', {
          params: { path: { id } },
        }),
      );
      return id;
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: queryKeys.toolCompartment(String(id)) });
      await invalidateAllTools(queryClient);
    },
  });
}

export function usePutRepairTools(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (toolIds: number[]) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/repairs/{id}/tools', {
          params: { path: { id: repairId } },
          body: { tool_ids: toolIds },
        }),
      );
      return res.tools;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) }),
        queryClient.invalidateQueries({ queryKey: ['tools', 'detail'] }),
      ]);
    },
  });
}
