import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';

import ConditionReportDetailScreen from '../../../app/condition-reports/[id]';
import RepairDetailScreen from '../../../app/repairs/[id]';
import VehicleConditionReportsScreen from '../../../app/vehicles/[id]/condition';
import ConditionFormScreen from '../../../app/vehicles/[id]/condition-form';
import VehicleOverviewScreen from '../../../app/vehicles/[id]/index';
import type { ConditionReport, ConditionReportSummary } from './helpers';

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

let mockApiVersion = 37;
let mockLengthUnit: 'mm' | 'in' = 'mm';
let mockPermissions: string[] = [
  'condition_reports.view',
  'condition_reports.write',
  'condition_reports.delete',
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
      length_unit: mockLengthUnit,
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

jest.mock('@/features/damageMap/hooks', () => ({
  useDamageMapAccess: () => ({
    supported: mockApiVersion >= 38,
    canView: mockPermissions.includes('condition_reports.view'),
    enabled: mockApiVersion >= 38 && mockPermissions.includes('condition_reports.view'),
    apiVersion: mockApiVersion,
  }),
  useDamageMarks: () => ({
    data: [],
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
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

const mockMotoVehicle = {
  ...mockCarVehicle,
  id: 11,
  make: 'Ducati',
  model: 'Monster',
  nickname: 'Monster',
  vehicle_type: 'motorcycle',
};

let mockCurrentVehicle = mockCarVehicle;

const mockReportSummary: ConditionReportSummary = {
  id: 50,
  vehicle_id: 10,
  report_date: '2026-12-15',
  odometer_km: 150000,
  title: 'Before winter',
  notes: '',
  measurements: {
    tread_front_left_mm: 5.5,
    tread_front_right_mm: 5.4,
    tread_rear_left_mm: 4.8,
    tread_rear_right_mm: 4.9,
    tread_front_mm: null,
    tread_rear_mm: null,
    pad_front_mm: 8,
    pad_rear_mm: 7,
    disc_front_mm: 22,
    disc_rear_mm: 19,
  },
  areas: [
    { area: 'body_paint', rating: 'good' },
    { area: 'interior', rating: 'good' },
    { area: 'underbody_rust', rating: 'poor' },
    { area: 'leaks', rating: 'fair' },
    { area: 'tyres', rating: 'good' },
    { area: 'brakes', rating: 'fair' },
  ],
  ratings: { good: 3, fair: 2, poor: 1, not_checked: 0 },
  findings: 1,
  open_findings: 1,
  created_at: '2026-12-15T10:00:00Z',
  updated_at: '2026-12-15T10:00:00Z',
};

const mockReportDetail: ConditionReport = {
  ...mockReportSummary,
  notes: 'General winter check',
  areas: [
    {
      id: 101,
      area: 'body_paint',
      rating: 'good',
      note: 'Clean paint',
      attachments: [],
      findings: [],
    },
    {
      id: 102,
      area: 'interior',
      rating: 'good',
      note: '',
      attachments: [],
      findings: [],
    },
    {
      id: 103,
      area: 'underbody_rust',
      rating: 'poor',
      note: 'Check wheel arches',
      attachments: [],
      findings: [
        {
          id: 201,
          area: 'underbody_rust',
          description: 'Surface rust at rear left arch',
          fixed: false,
          repair_id: null,
          repair: null,
          attachments: [
            {
              id: 301,
              original_name: 'rust-before.jpg',
              mime_type: 'image/jpeg',
              size_bytes: 2048,
              caption: '',
              work_log_entry_id: null,
              phase: 'before',
              url: '/api/v1/attachments/301',
              created_at: '2026-12-15T10:00:00Z',
            },
          ],
          created_at: '2026-12-15T10:00:00Z',
          updated_at: '2026-12-15T10:00:00Z',
        },
      ],
    },
    {
      id: 104,
      area: 'leaks',
      rating: 'fair',
      note: '',
      attachments: [],
      findings: [],
    },
    {
      id: 105,
      area: 'tyres',
      rating: 'good',
      note: '',
      attachments: [],
      findings: [],
    },
    {
      id: 106,
      area: 'brakes',
      rating: 'fair',
      note: '',
      attachments: [],
      findings: [],
    },
  ],
};

let mockReportsList: ConditionReportSummary[] = [mockReportSummary];
let mockCurrentReport: ConditionReport = mockReportDetail;

const mockCreateReport = jest.fn();
const mockReplaceReport = jest.fn();
const mockDeleteReport = jest.fn();
const mockCreateFinding = jest.fn();
const mockUpdateFinding = jest.fn();
const mockDeleteFinding = jest.fn();
const mockCreateRepairFromFinding = jest.fn();
const mockPatchPhase = jest.fn();
const mockDeleteAttachment = jest.fn();

jest.mock('./hooks', () => ({
  useConditionReports: () => ({
    data: mockReportsList,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useConditionReport: () => ({
    data: mockCurrentReport,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('@/features/inspections/hooks', () => ({
  useInspections: () => ({
    data: [],
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('./mutations', () => ({
  useCreateConditionReport: () => ({
    mutateAsync: mockCreateReport,
    isPending: false,
  }),
  useReplaceConditionReport: () => ({
    mutateAsync: mockReplaceReport,
    isPending: false,
  }),
  useDeleteConditionReport: () => ({
    mutateAsync: mockDeleteReport,
    isPending: false,
  }),
  useCreateConditionFinding: () => ({
    mutateAsync: mockCreateFinding,
    isPending: false,
  }),
  useUpdateConditionFinding: () => ({
    mutateAsync: mockUpdateFinding,
    isPending: false,
  }),
  useDeleteConditionFinding: () => ({
    mutateAsync: mockDeleteFinding,
    isPending: false,
  }),
  useCreateRepairFromFinding: () => ({
    mutateAsync: mockCreateRepairFromFinding,
    isPending: false,
  }),
  usePatchAttachmentPhase: () => ({
    mutateAsync: mockPatchPhase,
    isPending: false,
  }),
  useDeleteConditionAttachment: () => ({
    mutateAsync: mockDeleteAttachment,
    isPending: false,
  }),
}));

let mockRepair: Record<string, unknown> = {
  id: 77,
  vehicle_id: 10,
  title: 'Surface rust at rear left arch',
  status: 'planned',
  symptom: 'Surface rust at rear left arch',
  root_cause: '',
  special_tools: '',
  procedure_notes: '',
  fault_codes: [],
  tags: [],
  torque_specs: [],
  parts: [],
  parts_total_cents: 0,
  work_log: [],
  total_minutes: 0,
  attachments: [],
  origin: {
    kind: 'condition_finding',
    condition_report_id: 50,
    report_date: '2026-12-15',
    area: 'underbody_rust',
  },
};

jest.mock('@/features/read/hooks', () => ({
  useVehicle: () => ({
    data: mockCurrentVehicle,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useVehicleFillUps: () => ({
    data: { summary: { count: 0 } },
    isPending: false,
    isError: false,
  }),
  useRepair: () => ({
    data: mockRepair,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('@/features/tools/RepairToolsSection', () => ({
  RepairToolsSection: () => null,
}));

jest.mock('@/features/write/mutations', () => ({
  todayIsoDate: () => '2026-12-21',
  useSetRepairStatus: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateRepair: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateRepairPart: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCreateRepairPart: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCreateRepairWorkLog: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateRepairWorkLog: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteRepairWorkLog: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUnarchiveVehicle: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockApiVersion = 37;
  mockLengthUnit = 'mm';
  mockCurrentVehicle = mockCarVehicle;
  mockReportsList = [mockReportSummary];
  mockCurrentReport = mockReportDetail;
  mockPermissions = [
    'condition_reports.view',
    'condition_reports.write',
    'condition_reports.delete',
    'repairs.view',
    'repairs.write',
    'attachments.view',
    'notes.view',
  ];
  mockCreateReport.mockResolvedValue({ ...mockReportDetail, id: 99 });
  mockReplaceReport.mockResolvedValue(mockReportDetail);
  mockCreateFinding.mockResolvedValue({ id: 202 });
  mockUpdateFinding.mockResolvedValue({ id: 201 });
  mockCreateRepairFromFinding.mockResolvedValue({ repair: { id: 77 }, finding: { id: 201 } });
  mockPatchPhase.mockResolvedValue({ id: 301, phase: 'after' });
});

describe('Vehicle overview Condition Reports entry', () => {
  it('shows Condition reports entry when api_version >= 37 and condition_reports.view is granted', async () => {
    mockParams = { id: '10' };
    const { getByTestId } = await render(<VehicleOverviewScreen />);
    await fireEvent.press(getByTestId('vehicle-condition-row'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/vehicles/[id]/condition',
      params: { id: '10' },
    });
  });

  it('hides Condition reports entry when api_version < 37', async () => {
    mockApiVersion = 36;
    mockParams = { id: '10' };
    const { queryByTestId } = await render(<VehicleOverviewScreen />);
    expect(queryByTestId('vehicle-condition-row')).toBeNull();
  });

  it('hides Condition reports entry without condition_reports.view', async () => {
    mockPermissions = ['service_logs.view'];
    mockParams = { id: '10' };
    const { queryByTestId } = await render(<VehicleOverviewScreen />);
    expect(queryByTestId('vehicle-condition-row')).toBeNull();
  });
});

describe('VehicleConditionReportsScreen', () => {
  it('renders report rows with summary badges and navigates to detail and create form', async () => {
    mockParams = { id: '10' };
    const { getByText, getByTestId } = await render(<VehicleConditionReportsScreen />);

    expect(getByText('Before winter')).toBeTruthy();
    expect(getByText('3 good')).toBeTruthy();
    expect(getByText('2 fair')).toBeTruthy();
    expect(getByText('1 poor')).toBeTruthy();
    expect(getByText('1 open finding')).toBeTruthy();

    await fireEvent.press(getByTestId('condition-report-row-50'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/condition-reports/[id]',
      params: { id: '50' },
    });

    await fireEvent.press(getByTestId('condition-add-report-button'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/vehicles/[id]/condition-form',
      params: { id: '10' },
    });
  });

  it('hides New report button when condition_reports.write is missing', async () => {
    mockPermissions = ['condition_reports.view'];
    mockParams = { id: '10' };
    const { queryByTestId } = await render(<VehicleConditionReportsScreen />);
    expect(queryByTestId('condition-add-report-button')).toBeNull();
  });
});

describe('ConditionReportDetailScreen', () => {
  it('renders all 6 areas, measurements, findings, phase switch, and repair creation', async () => {
    mockParams = { id: '50' };
    const { getByText, getByTestId } = await render(<ConditionReportDetailScreen />);

    expect(getByText('Body and paint')).toBeTruthy();
    expect(getByText('Interior')).toBeTruthy();
    expect(getByText('Underbody and rust')).toBeTruthy();
    expect(getByText('Leaks')).toBeTruthy();
    expect(getByText('Tyres')).toBeTruthy();
    expect(getByText('Brakes')).toBeTruthy();
    expect(getByText('Front left 5.5 mm')).toBeTruthy();
    expect(getByText('Front 8 mm')).toBeTruthy();
    expect(getByText('Surface rust at rear left arch')).toBeTruthy();

    await fireEvent.press(getByTestId('finding-photo-phase-301'));
    await waitFor(() => {
      expect(mockPatchPhase).toHaveBeenCalledWith({ attachmentId: 301, phase: 'after' });
    });

    await fireEvent.press(getByTestId('finding-create-repair-201'));
    await waitFor(() => {
      expect(mockCreateRepairFromFinding).toHaveBeenCalledWith(201);
    });
  });

  it('displays translated error on 409 condition.finding_has_repair', async () => {
    mockParams = { id: '50' };
    mockCreateRepairFromFinding.mockRejectedValueOnce(
      new ApiError({ status: 409, code: 'condition.finding_has_repair' }),
    );
    const { getByTestId, findByText } = await render(<ConditionReportDetailScreen />);

    await fireEvent.press(getByTestId('finding-create-repair-201'));
    expect(
      await findByText('A repair project has already been created from this finding.'),
    ).toBeTruthy();
  });

  it('allows adding a finding to an area', async () => {
    mockParams = { id: '50' };
    const { getByTestId } = await render(<ConditionReportDetailScreen />);

    await fireEvent.press(getByTestId('condition-add-finding-leaks'));
    await fireEvent.changeText(
      getByTestId('condition-new-finding-input-leaks'),
      'Slight oil sweat at valve cover',
    );
    await fireEvent.press(getByTestId('condition-new-finding-save-leaks'));

    await waitFor(() => {
      expect(mockCreateFinding).toHaveBeenCalledWith({
        area: 'leaks',
        body: { description: 'Slight oil sweat at valve cover' },
      });
    });
  });
});

describe('ConditionFormScreen', () => {
  it('renders 4 tread inputs for a car and submits a new report', async () => {
    mockParams = { id: '10' };
    const { getByTestId, queryByTestId } = await render(<ConditionFormScreen />);

    expect(getByTestId('condition-measure-tread_front_left_mm')).toBeTruthy();
    expect(getByTestId('condition-measure-tread_rear_right_mm')).toBeTruthy();
    expect(queryByTestId('condition-measure-tread_front_mm')).toBeNull();

    await fireEvent.changeText(getByTestId('condition-form-title'), 'Spring walkaround');
    await fireEvent.press(getByTestId('condition-area-body_paint-rating-good'));
    await fireEvent.changeText(getByTestId('condition-measure-tread_front_left_mm'), '6.2');
    await fireEvent.press(getByTestId('condition-form-submit'));

    await waitFor(() => {
      expect(mockCreateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          report_date: '2026-12-21',
          odometer_km: 150000,
          title: 'Spring walkaround',
          measurements: expect.objectContaining({
            tread_front_left_mm: 6.2,
          }),
        }),
      );
    });
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/condition-reports/[id]',
      params: { id: '99' },
    });
  });

  it('renders 2 tread inputs for a motorcycle', async () => {
    mockCurrentVehicle = mockMotoVehicle;
    mockParams = { id: '11' };
    const { getByTestId, queryByTestId } = await render(<ConditionFormScreen />);

    expect(getByTestId('condition-measure-tread_front_mm')).toBeTruthy();
    expect(getByTestId('condition-measure-tread_rear_mm')).toBeTruthy();
    expect(queryByTestId('condition-measure-tread_front_left_mm')).toBeNull();
  });
});

describe('RepairDetailScreen origin badge/link', () => {
  it('renders clickable condition finding origin link and navigates to condition report', async () => {
    mockParams = { id: '77' };
    const { getByTestId, getByText } = await render(<RepairDetailScreen />);

    expect(
      getByText('From condition report of 2026-12-15 · Underbody and rust'),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('repair-origin-condition-link'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/condition-reports/[id]',
      params: { id: '50' },
    });
  });

  it('renders inspection defect origin badge when repair originated from an inspection', async () => {
    mockParams = { id: '77' };
    mockRepair = {
      ...mockRepair,
      origin: {
        kind: 'inspection_defect',
        inspection_id: 12,
        inspection_date: '2026-11-01',
        inspection_type_name: 'TÜV',
      },
    };
    const { getByTestId, getByText } = await render(<RepairDetailScreen />);

    expect(getByTestId('repair-origin-inspection-badge')).toBeTruthy();
    expect(getByText('From inspection TÜV of 2026-11-01')).toBeTruthy();
  });
});
