import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { useAuth } from '@/auth';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function useUpdateOdometer(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: {
      odometer_km: number;
      reading_date?: string;
      note?: string;
      confirm_decrease?: boolean;
      confirm_large_jump?: boolean;
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/vehicles/{id}/odometer', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useSetVehicleSale(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: {
      sold_on: string;
      odometer_km?: number | null;
      price_cents?: number | null;
      confirm_large_jump?: boolean;
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PUT('/vehicles/{id}/sale', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useUnarchiveVehicle(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/vehicles/{id}/unarchive', {
          params: { path: { id: vehicleId } },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useCreateServiceLog() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['ServiceLogInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(client.POST('/service-logs', { body }));
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      if (variables.vehicle_id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.vehicle(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.serviceLogs(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.serviceItemDefaults(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reminders(String(variables.vehicle_id)),
        });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.serviceLogs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
    },
  });
}

export function useUpdateServiceLog(logId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['ServiceLogInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PUT('/service-logs/{id}', {
          params: { path: { id: logId } },
          body,
        }),
      );
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.serviceLog(String(logId)) });
      if (variables.vehicle_id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.vehicle(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.serviceLogs(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.serviceItemDefaults(String(variables.vehicle_id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reminders(String(variables.vehicle_id)),
        });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.serviceLogs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
    },
  });
}

export function useCreateRepair() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['RepairInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(client.POST('/repairs', { body }));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
    },
  });
}

export function useSetRepairStatus(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: {
      status: string;
      completed_on?: string;
      completion_odometer_km?: number | null;
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/repairs/{id}/status', {
          params: { path: { id: repairId } },
          body,
        }),
      );
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      if (data.vehicle?.id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.vehicle(String(data.vehicle.id)),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reminders(String(data.vehicle.id)),
        });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
    },
  });
}

export function useUpdateRepairPart(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      partId: number;
      body: components['schemas']['RepairPartInput'];
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PATCH('/repair-parts/{id}', {
          params: { path: { id: params.partId } },
          body: params.body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
    },
  });
}

export function useCreateRepairPart(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['RepairPartInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/repairs/{id}/parts', {
          params: { path: { id: repairId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
    },
  });
}

export function useMarkReminderDone(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      reminderId: number;
      done_on?: string;
      odometer_km?: number | null;
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/reminders/{id}/done', {
          params: { path: { id: params.reminderId } },
          body: {
            done_on: params.done_on,
            odometer_km: params.odometer_km,
          },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function usePauseReminder(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reminderId: number) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/reminders/{id}/pause', {
          params: { path: { id: reminderId } },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useResumeReminder(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reminderId: number) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/reminders/{id}/resume', {
          params: { path: { id: reminderId } },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useUpdateHours(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      meterId: number;
      hours: number;
      reading_date?: string;
      note?: string;
      confirm_decrease?: boolean;
      confirm_large_jump?: boolean;
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/hour-meters/{id}/readings', {
          params: { path: { id: params.meterId } },
          body: {
            hours: params.hours,
            reading_date: params.reading_date,
            note: params.note,
            confirm_decrease: params.confirm_decrease,
            confirm_large_jump: params.confirm_large_jump,
          },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reminders(String(vehicleId)) });
    },
  });
}

export function useUpdateRepair(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['RepairInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PATCH('/repairs/{id}', {
          params: { path: { id: repairId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}


export function useCreateTyreSwap(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['TyreSwapInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/vehicles/{id}/tyre-swaps', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tyreSets(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tyreSwaps(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
    },
  });
}

export function useCreateTyreTread(tyreSetId: number, vehicleId?: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['TyreTreadInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/tyre-sets/{id}/tread', {
          params: { path: { id: tyreSetId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tyreTread(String(tyreSetId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tyreSet(String(tyreSetId)) });
      if (vehicleId && Number.isFinite(vehicleId)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.tyreSets(String(vehicleId)) });
      }
    },
  });
}

export function useSaveTyreSpareWheel(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['TyreSpareWheelInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PUT('/vehicles/{id}/spare-wheel', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.tyreSpareWheel(String(vehicleId)), data.spare_wheel);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.tyreSpareWheel(String(vehicleId)),
      });
    },
  });
}

export function useDeleteTyreSpareWheel(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.DELETE('/vehicles/{id}/spare-wheel', {
          params: { path: { id: vehicleId } },
        }),
      );
    },
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.tyreSpareWheel(String(vehicleId)), null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.tyreSpareWheel(String(vehicleId)),
      });
    },
  });
}

export function useCreateRepairWorkLog(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['RepairWorkLogInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/repairs/{id}/work-log', {
          params: { path: { id: repairId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateRepairWorkLog(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (args: {
      entryId: number;
      body: components['schemas']['RepairWorkLogPatch'];
    }) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PATCH('/repair-work-log/{id}', {
          params: { path: { id: args.entryId } },
          body: args.body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeleteRepairWorkLog(repairId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (entryId: number) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.DELETE('/repair-work-log/{id}', {
          params: { path: { id: entryId } },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repair(String(repairId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useSetFuelLogging(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PUT('/vehicles/{id}/fuel-logging', {
          params: { path: { id: vehicleId } },
          body: { enabled },
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.fillUps(String(vehicleId)) });
    },
  });
}

export function useCreateFillUp(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['FillUpInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.POST('/vehicles/{id}/fill-ups', {
          params: { path: { id: vehicleId } },
          body,
        }),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.fillUps(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateFillUp(vehicleId: number, fillUpId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: components['schemas']['FillUpInput']) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.PUT('/fill-ups/{id}', {
          params: { path: { id: fillUpId } },
          body,
        }),
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.fillUp(String(fillUpId)), data.fill_up);
      void queryClient.invalidateQueries({ queryKey: queryKeys.fillUps(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeleteFillUp(vehicleId: number) {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (fillUpId: number) => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(
        client.DELETE('/fill-ups/{id}', {
          params: { path: { id: fillUpId } },
        }),
      );
    },
    onSuccess: (_data, fillUpId) => {
      queryClient.removeQueries({ queryKey: queryKeys.fillUp(String(fillUpId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.fillUps(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicle(String(vehicleId)) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vehicles });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
