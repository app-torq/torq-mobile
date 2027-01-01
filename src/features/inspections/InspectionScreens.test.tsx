import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';

import InspectionDetailScreen from '../../../app/inspections/[id]';
import VehicleOverviewScreen from '../../../app/vehicles/[id]/index';
import InspectionFormScreen from '../../../app/vehicles/[id]/inspection-form';
import VehicleInspectionsScreen from '../../../app/vehicles/[id]/inspections';
import VehicleRemindersScreen from '../../../app/vehicles/[id]/reminders';
import type { Inspection, InspectionType, Reminder } from './helpers';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/api/OfflineContext', () => ({
  useOffline: () => ({ isOffline: false, markOnline: jest.fn(), markOffline: jest.fn() }),
}));

jest.mock('@/notifications', () => ({
  getNotificationPermissionState: jest.fn().mockResolvedValue('granted'),
  loadNotificationPrefs: jest.fn().mockResolvedValue({ prompted: true, enabled: true }),
  requestNotificationPermission: jest.fn().mockResolvedValue('granted'),
  saveNotificationPrefs: jest.fn().mockResolvedValue(undefined),
}));

let mockApiVersion = 37;
let mockPermissions: string[] = [
  'inspections.view',
  'inspections.write',
  'inspections.delete',
  'inspection_tracking.manage',
  'reminders.view',
  'reminders.write',
  'repairs.view',
  'repairs.write',
  'attachments.view',
  'notes.view',
];

jest.mock('@/auth', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      role: 'user',
      role_builtin_key: 'member',
      permissions: mockPermissions,
      locale: 'en',
      date_format: 'YYYY-MM-DD',
      number_format: 'point',
      currency_code: 'EUR',
      currency_symbol: '€',
      length_unit: 'mm',
    },
    instance: { api_version: mockApiVersion, markdown: false, max_upload_mb: 10 },
    serverInfo: { api_version: mockApiVersion, max_upload_mb: 10 },
    serverUrl: 'https://torq.example.com',
    token: 'tok_test',
    userAgent: 'torq/1.0.0',
  }),
  canSeeArea: (_user: unknown, area: string) => mockPermissions.includes(area),
  hasUserPermission: (_user: unknown, perm: string) => mockPermissions.includes(perm),
}));

const baseVehicle = {
  id: 10,
  make: 'BMW',
  model: '325i',
  year: 1995,
  nickname: 'E36',
  vehicle_type: 'car',
  has_odometer: true,
  current_odometer_km: 150000,
  odometer_unit: 'km' as const,
  hour_meters: [],
  reminder_counts: { overdue: 0, due_soon: 0 },
  fuel_logging: false,
  inspection_tracking: true,
  vin: null,
  license_plate: 'B-E36',
  engine_code: null,
  chassis_code: null,
  fuel_type: 'petrol',
  displacement_cc: 2494,
  power_kw: 141,
  power_w: 141000,
  avatar_url: null,
  shared_by: null,
};

let mockVehicle = { ...baseVehicle };

const sampleType: InspectionType = {
  id: 1,
  vehicle_id: 10,
  name: 'HU / TÜV',
  interval_months: 24,
  lead_days: 30,
  latest_inspection_id: 100,
  next_due_date: '2028-06-15',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-06-15T00:00:00Z',
};

const sampleInspection: Inspection = {
  id: 100,
  vehicle_id: 10,
  inspection_type_id: 1,
  inspection_type_name: 'HU / TÜV',
  inspection_date: '2026-06-15',
  odometer_km: 148500,
  result: 'passed_with_defects',
  next_due_date: '2028-06-15',
  notes: 'Rear brake hose starting to crack.',
  defects: [
    {
      id: 201,
      description: 'Left rear brake hose cracked',
      repair_id: null,
      repair: null,
    },
    {
      id: 202,
      description: 'Headlight alignment low',
      repair_id: 77,
      repair: {
        id: 77,
        title: 'Headlight alignment low',
        status: 'planned',
      },
    },
  ],
  attachments: [
    {
      id: 301,
      original_name: 'tuv-report.pdf',
      mime_type: 'application/pdf',
      size_bytes: 120400,
      caption: 'Inspection report',
      url: '/api/v1/attachments/301',
      created_at: '2026-06-15T10:00:00Z',
    },
  ],
  created_at: '2026-06-15T10:00:00Z',
  updated_at: '2026-06-15T10:00:00Z',
};

let mockTypes: InspectionType[] = [sampleType];
let mockInspections: Inspection[] = [sampleInspection];
let mockInspectionDetail: Inspection = sampleInspection;

const mockReminders: Reminder[] = [
  {
    id: 1,
    vehicle_id: 10,
    title: 'HU / TÜV',
    service_category_id: null,
    inspection_type_id: 1,
    hour_meter_id: null,
    interval_days: null,
    interval_km: null,
    interval_hours: null,
    interval_months: 24,
    last_done_hours: null,
    last_done_unknown: false,
    lead_km: null,
    lead_hours: null,
    lead_days: 30,
    paused: false,
    state: 'due_soon',
    state_trigger: 'time',
    start_date: '2025-01-05',
    start_hours: null,
    start_odometer_km: 0,
    next_due_date: '2027-01-05',
    next_due_km: null,
    next_due_hours: null,
    remaining_days: 15,
    remaining_km: null,
    remaining_hours: null,
    baseline: { source: 'inspection', date: '2025-01-05', odometer_km: 0, hours: null },
  },
  {
    id: 2,
    vehicle_id: 10,
    title: 'Oil change',
    service_category_id: 1,
    inspection_type_id: null,
    hour_meter_id: null,
    interval_days: null,
    interval_km: 10000,
    interval_hours: null,
    interval_months: 12,
    last_done_hours: null,
    last_done_unknown: false,
    lead_km: 1000,
    lead_hours: null,
    lead_days: 30,
    paused: false,
    state: 'upcoming',
    state_trigger: 'km',
    start_date: '2026-06-01',
    start_hours: null,
    start_odometer_km: 150000,
    next_due_date: '2027-06-01',
    next_due_km: 160000,
    next_due_hours: null,
    remaining_days: 162,
    remaining_km: 10000,
    remaining_hours: null,
    baseline: { source: 'service_log', date: '2026-06-01', odometer_km: 150000, hours: null },
  },
];

const mockSetTracking = jest.fn().mockResolvedValue(baseVehicle);
const mockCreateInspection = jest.fn().mockResolvedValue(sampleInspection);
const mockCreateRepairFromDefect = jest.fn();
const mockPauseReminder = jest.fn().mockResolvedValue(undefined);
const mockResumeReminder = jest.fn().mockResolvedValue(undefined);
const mockMarkReminderDone = jest.fn().mockResolvedValue(undefined);

jest.mock('@/features/read/hooks', () => ({
  useVehicle: () => ({
    data: mockVehicle,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useVehicleFillUps: () => ({
    data: { items: [], summary: { count: 0 } },
    isPending: false,
    isError: false,
  }),
  useReminders: () => ({
    data: mockReminders,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useServicePlan: () => ({
    data: [],
    isPending: false,
    isError: false,
  }),
  useServiceCategories: () => ({
    data: [],
    isPending: false,
  }),
}));

jest.mock('@/features/inspections/hooks', () => ({
  useInspectionTypes: () => ({
    data: mockTypes,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useInspections: () => ({
    data: mockInspections,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useInspection: () => ({
    data: mockInspectionDetail,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('@/features/inspections/mutations', () => ({
  useSetInspectionTracking: () => ({ mutateAsync: mockSetTracking, isPending: false }),
  useDeleteInspectionType: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCreateInspection: () => ({ mutateAsync: mockCreateInspection, isPending: false }),
  useReplaceInspection: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteInspection: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCreateRepairFromDefect: () => ({ mutateAsync: mockCreateRepairFromDefect, isPending: false }),
  useDeleteInspectionAttachment: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

jest.mock('@/features/write/mutations', () => ({
  todayIsoDate: () => '2026-12-21',
  useMarkReminderDone: () => ({ mutateAsync: mockMarkReminderDone, isPending: false }),
  usePauseReminder: () => ({ mutateAsync: mockPauseReminder, isPending: false }),
  useResumeReminder: () => ({ mutateAsync: mockResumeReminder, isPending: false }),
  useUnarchiveVehicle: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockApiVersion = 37;
  mockPermissions = [
    'inspections.view',
    'inspections.write',
    'inspections.delete',
    'inspection_tracking.manage',
    'reminders.view',
    'reminders.write',
    'repairs.view',
    'repairs.write',
    'attachments.view',
    'notes.view',
  ];
  mockVehicle = { ...baseVehicle };
  mockTypes = [sampleType];
  mockInspections = [sampleInspection];
  mockInspectionDetail = sampleInspection;
  mockParams = { id: '10' };
});

describe('Vehicle inspections screens & reminders integration', () => {
  it('shows Inspections entry on vehicle overview when api_version >= 37 and gated properly', async () => {
    const { getByTestId, queryByTestId, rerender } = await render(<VehicleOverviewScreen />);
    expect(getByTestId('vehicle-inspections-row')).toBeTruthy();

    mockApiVersion = 36;
    await rerender(<VehicleOverviewScreen />);
    expect(queryByTestId('vehicle-inspections-row')).toBeNull();
  });

  it('toggles inspection_tracking and disables writes while keeping history readable when off', async () => {
    const { getByTestId, queryByTestId, rerender } = await render(<VehicleInspectionsScreen />);
    expect(getByTestId('inspection-tracking-switch')).toBeTruthy();
    expect(getByTestId('inspection-type-add-button')).toBeTruthy();
    expect(getByTestId('inspection-row-100')).toBeTruthy();

    await fireEvent(getByTestId('inspection-tracking-switch'), 'valueChange', false);
    expect(mockSetTracking).toHaveBeenCalledWith(false);

    mockVehicle = { ...baseVehicle, inspection_tracking: false };
    await rerender(<VehicleInspectionsScreen />);
    expect(getByTestId('inspection-tracking-off-notice')).toBeTruthy();
    expect(queryByTestId('inspection-type-add-button')).toBeNull();
    expect(queryByTestId('inspection-record-button')).toBeNull();
    expect(getByTestId('inspection-row-100')).toBeTruthy();
  });

  it('auto-computes next_due_date in inspection form and respects manual edits', async () => {
    mockParams = { id: '10', typeId: '1' };
    const { getByTestId } = await render(<InspectionFormScreen />);

    expect(getByTestId('inspection-next-due-input').props.value).toBe('2028-12-21');

    await fireEvent.changeText(getByTestId('inspection-date-input'), '2026-01-31');
    expect(getByTestId('inspection-next-due-input').props.value).toBe('2028-01-31');

    await fireEvent.changeText(getByTestId('inspection-next-due-input'), '2026-03-01');
    await fireEvent.changeText(getByTestId('inspection-date-input'), '2026-02-01');
    expect(getByTestId('inspection-next-due-input').props.value).toBe('2026-03-01');

    await fireEvent.press(getByTestId('inspection-save-button'));
    await waitFor(() => {
      expect(mockCreateInspection).toHaveBeenCalledWith(
        expect.objectContaining({
          inspection_type_id: 1,
          inspection_date: '2026-02-01',
          next_due_date: '2026-03-01',
          result: 'passed',
        }),
      );
    });
  });

  it('renders defects, linked repairs, PDF attachments, and handles 409 defect_has_repair', async () => {
    mockParams = { id: '100' };
    mockCreateRepairFromDefect.mockRejectedValueOnce(
      new ApiError({ status: 409, code: 'inspections.defect_has_repair' }),
    );

    const { getByTestId } = await render(<InspectionDetailScreen />);
    expect(getByTestId('inspection-defect-create-repair-201')).toBeTruthy();
    expect(getByTestId('inspection-defect-repair-link-202')).toBeTruthy();
    expect(getByTestId('inspection-attachment-download-301')).toBeTruthy();
    expect(getByTestId('inspection-attachment-pdf-button')).toBeTruthy();

    await fireEvent.press(getByTestId('inspection-defect-create-repair-201'));
    await waitFor(() => {
      expect(mockCreateRepairFromDefect).toHaveBeenCalledWith(201);
      expect(getByTestId('inspection-detail-error')).toBeTruthy();
    });
  });

  it('shows inspection-managed badge, hides mark-done, and allows pause on reminders screen', async () => {
    mockParams = { id: '10' };
    const { getByTestId, queryByTestId } = await render(<VehicleRemindersScreen />);

    // Reminder 1 is inspection-managed: no Mark done, has Record inspection and Pause
    expect(queryByTestId('reminder-mark-done-1')).toBeNull();
    expect(getByTestId('reminder-record-inspection-1')).toBeTruthy();
    expect(getByTestId('reminder-toggle-pause-1')).toBeTruthy();

    // Reminder 2 is normal: has Mark done and Pause, no Record inspection
    expect(getByTestId('reminder-mark-done-2')).toBeTruthy();
    expect(queryByTestId('reminder-record-inspection-2')).toBeNull();

    await fireEvent.press(getByTestId('reminder-toggle-pause-1'));
    expect(mockPauseReminder).toHaveBeenCalledWith(1);
  });
});
