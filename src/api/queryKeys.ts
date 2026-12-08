export const queryKeys = {
  instance: ['instance'] as const,
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  vehicles: ['vehicles'] as const,
  vehicle: (id: string) => ['vehicles', id] as const,
  vehicleSpecs: (id: string) => ['vehicles', id, 'specs'] as const,
  serviceItemDefaults: (vehicleId: string) =>
    ['vehicles', vehicleId, 'service-item-defaults'] as const,
  serviceLogs: (vehicleId?: string) =>
    vehicleId ? (['service-logs', vehicleId] as const) : (['service-logs'] as const),
  serviceLog: (id: string) => ['service-logs', 'detail', id] as const,
  serviceCategories: ['service-categories'] as const,
  reminders: (vehicleId?: string) =>
    vehicleId ? (['reminders', vehicleId] as const) : (['reminders'] as const),
  repairs: (vehicleId?: string) =>
    vehicleId ? (['repairs', vehicleId] as const) : (['repairs'] as const),
  repair: (id: string) => ['repairs', 'detail', id] as const,
  catalogMeta: ['catalog', 'meta'] as const,
};
