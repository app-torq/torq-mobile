export const queryKeys = {
  instance: ['instance'] as const,
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  vehicles: ['vehicles'] as const,
  vehicle: (id: string) => ['vehicles', id] as const,
  vehicleSpecs: (id: string) => ['vehicles', id, 'specs'] as const,
  handoverDocuments: (vehicleId: string) => ['vehicles', vehicleId, 'handover-documents'] as const,
  serviceItemDefaults: (vehicleId: string, excludeServiceLogId?: number) =>
    excludeServiceLogId !== undefined
      ? (['vehicles', vehicleId, 'service-item-defaults', String(excludeServiceLogId)] as const)
      : (['vehicles', vehicleId, 'service-item-defaults'] as const),
  servicePlan: (vehicleId: string) => ['vehicles', vehicleId, 'service-plan'] as const,
  serviceLogs: (vehicleId?: string) =>
    vehicleId ? (['service-logs', vehicleId] as const) : (['service-logs'] as const),
  serviceLog: (id: string) => ['service-logs', 'detail', id] as const,
  serviceCategories: ['service-categories'] as const,
  reminders: (vehicleId?: string) =>
    vehicleId ? (['reminders', vehicleId] as const) : (['reminders'] as const),
  repairs: (vehicleId?: string) =>
    vehicleId ? (['repairs', vehicleId] as const) : (['repairs'] as const),
  repair: (id: string) => ['repairs', 'detail', id] as const,
  tyreSets: (vehicleId: string) => ['vehicles', vehicleId, 'tyre-sets'] as const,
  tyreSet: (id: string) => ['tyre-sets', id] as const,
  tyreSwaps: (vehicleId: string) => ['vehicles', vehicleId, 'tyre-swaps'] as const,
  tyreTread: (tyreSetId: string) => ['tyre-sets', tyreSetId, 'tread'] as const,
  tyreSpareWheel: (vehicleId: string) => ['vehicles', vehicleId, 'spare-wheel'] as const,
  fillUps: (vehicleId: string) => ['vehicles', vehicleId, 'fill-ups'] as const,
  fillUp: (id: string) => ['fill-ups', id] as const,
  vehicleAccessories: (vehicleId: string) => ['vehicles', vehicleId, 'accessories'] as const,
  allAccessories: (vehicleId?: string) =>
    vehicleId ? (['accessories', vehicleId] as const) : (['accessories'] as const),
  accessory: (id: string) => ['accessories', 'detail', id] as const,
  catalogMeta: ['catalog', 'meta'] as const,
  search: (q: string, kinds?: string, vehicleId?: string) =>
    ['search', q, kinds ?? '', vehicleId ?? ''] as const,
  libraryDocuments: (filter?: { vehicleId?: string; general?: boolean }) =>
    [
      'library',
      'documents',
      filter?.general ? 'general' : (filter?.vehicleId ?? 'all'),
    ] as const,
  libraryDocument: (id: string) => ['library', 'document', id] as const,
  libraryPages: (id: string) => ['library', 'document', id, 'pages'] as const,
  libraryPage: (id: string, page: number) =>
    ['library', 'document', id, 'pages', String(page)] as const,
  libraryBookmarks: (id: string) => ['library', 'document', id, 'bookmarks'] as const,
  librarySearch: (
    q: string,
    options?: { vehicleId?: string; general?: boolean; documentIds?: number[] },
  ) =>
    [
      'library',
      'search',
      q,
      options?.general ? 'general' : (options?.vehicleId ?? 'all'),
      options?.documentIds?.length ? options.documentIds.join(',') : '',
    ] as const,
  webdavCredentials: ['me', 'webdav'] as const,
  webdavFiles: (path: string) => ['library', 'webdav', 'files', path] as const,
  toolStorage: ['tools', 'storage'] as const,
  toolLocation: (id: string) => ['tools', 'locations', id] as const,
  toolUnit: (id: string) => ['tools', 'units', id] as const,
  toolCompartment: (id: string) => ['tools', 'compartments', id] as const,
  toolsList: (params?: { q?: string; status?: string; stored?: 'false' }) =>
    ['tools', 'list', params?.q ?? '', params?.status ?? '', params?.stored ?? ''] as const,
  toolDetail: (id: string) => ['tools', 'detail', id] as const,
  toolCategories: ['tools', 'categories'] as const,
  conditionReports: (vehicleId: string) => ['vehicles', vehicleId, 'condition-reports'] as const,
  conditionReport: (id: string) => ['condition-reports', 'detail', id] as const,
  conditionFindings: (vehicleId: string) => ['vehicles', vehicleId, 'condition-findings'] as const,
  damageMarks: (vehicleId: string) => ['vehicles', vehicleId, 'damage-marks'] as const,
  damageMark: (id: string) => ['damage-marks', 'detail', id] as const,
  inspectionTypes: (vehicleId: string) => ['vehicles', vehicleId, 'inspection-types'] as const,
  inspections: (vehicleId: string) => ['vehicles', vehicleId, 'inspections'] as const,
  inspection: (id: string) => ['inspections', 'detail', id] as const,
};
