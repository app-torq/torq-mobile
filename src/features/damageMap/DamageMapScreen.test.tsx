import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import { ApiError } from '@/api/errors';

import VehicleConditionReportsScreen from '../../../app/vehicles/[id]/condition';
import VehicleDamageMapScreen from '../../../app/vehicles/[id]/damage-map';
import VehicleOverviewScreen from '../../../app/vehicles/[id]/index';
import type { ConditionFindingRef, DamageMark } from './helpers';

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

let mockApiVersion = 38;
let mockPermissions: string[] = [
  'condition_reports.view',
  'condition_reports.write',
  'condition_reports.delete',
  'attachments.view',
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

const mockCarVehicle = {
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
  inspection_tracking: false,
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

const mockBikeVehicle = {
  ...mockCarVehicle,
  id: 20,
  make: 'Honda',
  model: 'CB750',
  nickname: 'SevenFifty',
  vehicle_type: 'motorcycle',
};

const mockVanVehicle = {
  ...mockCarVehicle,
  id: 30,
  make: 'Fiat',
  model: 'Ducato',
  nickname: 'Camper',
  vehicle_type: 'van',
};

let mockVehicleData = mockCarVehicle;

jest.mock('@/features/read/hooks', () => ({
  useVehicle: () => ({
    data: mockVehicleData,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useVehicleFillUps: () => ({ data: undefined }),
}));

jest.mock('@/features/inspections/hooks', () => ({
  useInspections: () => ({ data: [] }),
}));

jest.mock('@/features/write/mutations', () => ({
  useUnarchiveVehicle: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

jest.mock('@/features/condition/hooks', () => ({
  useConditionReports: () => ({
    data: [],
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

const sampleFinding: ConditionFindingRef = {
  id: 501,
  report_id: 42,
  report_date: '2026-12-01',
  report_title: 'Winter check',
  area: 'underbody_rust',
  description: 'Rust bubble near rear arch',
  fixed: false,
  repair_log_id: 77,
};

const sampleMarks: DamageMark[] = [
  {
    id: 1,
    vehicle_id: 10,
    view: 'top',
    x: 0.3,
    y: 0.4,
    kind: 'damage',
    note: 'Stone chip on bonnet',
    fixed: false,
    finding_id: null,
    finding: null,
    attachments: [],
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
  },
  {
    id: 2,
    vehicle_id: 10,
    view: 'top',
    x: 0.7,
    y: 0.6,
    kind: 'rust',
    note: 'Arch bubble',
    fixed: true,
    finding_id: 501,
    finding: sampleFinding,
    attachments: [],
    created_at: '2026-12-11T09:00:00Z',
    updated_at: '2026-12-11T09:00:00Z',
  },
  {
    id: 3,
    vehicle_id: 10,
    view: 'left',
    x: 0.5,
    y: 0.8,
    kind: 'leak',
    note: 'Oil drip under sump',
    fixed: false,
    finding_id: null,
    finding: null,
    attachments: [],
    created_at: '2026-12-12T09:00:00Z',
    updated_at: '2026-12-12T09:00:00Z',
  },
];

let mockMarksData: DamageMark[] = sampleMarks;
let mockFindingsData: ConditionFindingRef[] = [sampleFinding];

const mockCreateMutateAsync = jest.fn();
const mockReplaceMutateAsync = jest.fn();
const mockDeleteMutateAsync = jest.fn();
const mockDeleteAttachmentMutateAsync = jest.fn();

jest.mock('./hooks', () => ({
  useDamageMapAccess: () => ({
    supported: mockApiVersion >= 38,
    canView: mockPermissions.includes('condition_reports.view'),
    enabled:
      mockApiVersion >= 38 && mockPermissions.includes('condition_reports.view'),
    apiVersion: mockApiVersion,
  }),
  useDamageMarks: () => ({
    data: mockMarksData,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useDamageMark: (id: number | null) => ({
    data: id ? mockMarksData.find((m) => m.id === id) : undefined,
    isPending: false,
    refetch: jest.fn(),
  }),
  useConditionFindings: () => ({
    data: mockFindingsData,
    isPending: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('./mutations', () => ({
  useCreateDamageMark: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useReplaceDamageMark: () => ({
    mutateAsync: mockReplaceMutateAsync,
    isPending: false,
  }),
  useDeleteDamageMark: () => ({
    mutateAsync: mockDeleteMutateAsync,
    isPending: false,
  }),
  useDeleteDamageMarkAttachment: () => ({
    mutateAsync: mockDeleteAttachmentMutateAsync,
    isPending: false,
  }),
}));

jest.mock('@/features/write/PhotoPickerSection', () => ({
  PhotoPickerSection: () => null,
}));

describe('Damage Map screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApiVersion = 38;
    mockPermissions = [
      'condition_reports.view',
      'condition_reports.write',
      'condition_reports.delete',
      'attachments.view',
    ];
    mockVehicleData = mockCarVehicle;
    mockMarksData = sampleMarks;
    mockFindingsData = [sampleFinding];
    mockParams = { id: '10' };
  });

  it('gates the Damage Map row on VehicleOverviewScreen to API level 38+', async () => {
    mockApiVersion = 37;
    const { queryByTestId, rerender } = await render(<VehicleOverviewScreen />);
    expect(queryByTestId('vehicle-damage-map-row')).toBeNull();

    mockApiVersion = 38;
    await rerender(<VehicleOverviewScreen />);
    const row = queryByTestId('vehicle-damage-map-row');
    expect(row).not.toBeNull();
    fireEvent.press(row!);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/vehicles/[id]/damage-map',
      params: { id: '10' },
    });
  });

  it('shows the Damage Map entry card with open mark count on Condition Reports screen', async () => {
    const { getByTestId, getByText } = await render(<VehicleConditionReportsScreen />);
    expect(getByTestId('condition-damage-map-entry')).toBeTruthy();
    expect(getByText('2 open marks')).toBeTruthy();
    fireEvent.press(getByTestId('condition-damage-map-entry'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/vehicles/[id]/damage-map',
      params: { id: '10' },
    });
  });

  it('renders car and motorcycle outlines and switches views', async () => {
    const { getByTestId, queryByTestId, rerender } = await render(
      <VehicleDamageMapScreen />,
    );
    expect(getByTestId('damage-map-outline-car-top')).toBeTruthy();
    expect(getByTestId('damage-map-pin-1')).toBeTruthy();
    // Fixed mark #2 is hidden until Show fixed is turned on.
    expect(queryByTestId('damage-map-pin-2')).toBeNull();

    await fireEvent.press(getByTestId('damage-map-view-left'));
    expect(getByTestId('damage-map-outline-car-left')).toBeTruthy();
    expect(getByTestId('damage-map-pin-3')).toBeTruthy();

    mockVehicleData = mockBikeVehicle;
    await rerender(<VehicleDamageMapScreen />);
    expect(getByTestId('damage-map-outline-motorcycle-left')).toBeTruthy();

    mockVehicleData = mockVanVehicle;
    await rerender(<VehicleDamageMapScreen />);
    expect(getByTestId('damage-map-outline-van-left')).toBeTruthy();
    expect(queryByTestId('damage-map-van-sliding-door')).toBeNull();

    await fireEvent.press(getByTestId('damage-map-view-right'));
    expect(getByTestId('damage-map-outline-van-right')).toBeTruthy();
    expect(getByTestId('damage-map-van-sliding-door')).toBeTruthy();

    await fireEvent.press(getByTestId('damage-map-view-top'));
    expect(getByTestId('damage-map-outline-van-top')).toBeTruthy();

    await fireEvent.press(getByTestId('damage-map-view-front'));
    expect(getByTestId('damage-map-outline-van-front')).toBeTruthy();

    await fireEvent.press(getByTestId('damage-map-view-rear'));
    expect(getByTestId('damage-map-outline-van-rear')).toBeTruthy();
  });

  it('filters marks by kind and show-fixed toggle', async () => {
    const { getByTestId, queryByTestId } = await render(<VehicleDamageMapScreen />);
    expect(getByTestId('damage-map-list-item-1')).toBeTruthy();
    expect(queryByTestId('damage-map-list-item-2')).toBeNull();

    await fireEvent(getByTestId('damage-map-show-fixed-switch'), 'valueChange', true);
    expect(getByTestId('damage-map-list-item-2')).toBeTruthy();

    await fireEvent.press(getByTestId('damage-map-filter-rust'));
    expect(queryByTestId('damage-map-list-item-1')).toBeNull();
    expect(getByTestId('damage-map-list-item-2')).toBeTruthy();
  });

  it('creates a mark by tapping the outline and handles 409 damage_marks.limit_reached', async () => {
    mockCreateMutateAsync.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'damage_marks.limit_reached',
      }),
    );

    const { getByTestId } = await render(<VehicleDamageMapScreen />);
    const pressable = getByTestId('damage-map-outline-pressable');
    await fireEvent(pressable, 'press', {
      nativeEvent: { locationX: 200, locationY: 100 },
    });

    expect(getByTestId('damage-mark-modal')).toBeTruthy();
    await fireEvent.changeText(getByTestId('damage-mark-note-input'), 'New dent');
    await fireEvent.press(getByTestId('damage-mark-save-button'));

    await waitFor(() => {
      expect(getByTestId('damage-mark-modal-error')).toBeTruthy();
    });

    // Retry succeeds and transitions modal to edit mode with photo picker visible.
    const created: DamageMark = {
      ...sampleMarks[0]!,
      id: 99,
      x: 0.5,
      y: 0.5,
      note: 'New dent',
    };
    mockCreateMutateAsync.mockResolvedValueOnce(created);
    await fireEvent.press(getByTestId('damage-mark-save-button'));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          view: 'top',
          x: 0.5,
          y: 0.5,
          kind: 'damage',
          note: 'New dent',
          fixed: false,
          finding_id: null,
        }),
      );
      expect(getByTestId('damage-mark-photos-section')).toBeTruthy();
    });
  });

  it('links a condition report finding, moves a mark, and deletes a mark', async () => {
    mockReplaceMutateAsync.mockResolvedValue({ ...sampleMarks[0]!, finding_id: 501 });
    mockDeleteMutateAsync.mockResolvedValue(1);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      const destructive = buttons?.find((b) => b.style === 'destructive');
      destructive?.onPress?.();
    });

    const { getByTestId } = await render(<VehicleDamageMapScreen />);
    await fireEvent.press(getByTestId('damage-map-pin-1'));

    // Link finding 501
    await fireEvent.press(getByTestId('damage-mark-finding-trigger'));
    await fireEvent.press(getByTestId('damage-mark-finding-option-501'));
    expect(getByTestId('damage-mark-linked-finding')).toBeTruthy();

    await fireEvent.press(getByTestId('damage-mark-save-button'));
    await waitFor(() => {
      expect(mockReplaceMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          markId: 1,
          body: expect.objectContaining({ finding_id: 501 }),
        }),
      );
    });

    // Move mark
    await fireEvent.press(getByTestId('damage-map-pin-1'));
    await fireEvent.press(getByTestId('damage-mark-move-button'));
    expect(getByTestId('damage-map-move-banner')).toBeTruthy();
    await fireEvent(getByTestId('damage-map-outline-pressable'), 'press', {
      nativeEvent: { locationX: 100, locationY: 50 },
    });
    await waitFor(() => {
      expect(mockReplaceMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          markId: 1,
          body: expect.objectContaining({ x: 0.25, y: 0.25 }),
        }),
      );
    });

    // Delete mark
    await fireEvent.press(getByTestId('damage-mark-delete-button'));
    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith(1);
    });

    alertSpy.mockRestore();
  });

  it('respects read-only and attachment permissions', async () => {
    mockPermissions = ['condition_reports.view'];
    const { getByTestId, queryByTestId } = await render(<VehicleDamageMapScreen />);

    await fireEvent.press(getByTestId('damage-map-pin-1'));
    expect(queryByTestId('damage-mark-save-button')).toBeNull();
    expect(queryByTestId('damage-mark-move-button')).toBeNull();
    expect(queryByTestId('damage-mark-delete-button')).toBeNull();
    expect(queryByTestId('damage-mark-photos-section')).toBeNull();
  });
});
