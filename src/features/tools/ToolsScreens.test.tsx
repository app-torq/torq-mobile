import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import ToolDetailScreen from '../../../app/tools/[id]';
import ToolsIndexScreen from '../../../app/tools/index';
import ToolUnitDetailScreen from '../../../app/tools/units/[id]';
import { RepairToolsSection } from './RepairToolsSection';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/api/OfflineContext', () => ({
  useOffline: () => ({ isOffline: false, markOnline: jest.fn(), markOffline: jest.fn() }),
}));

let mockPermissions = ['tools.view', 'tools.write', 'tools.delete', 'repairs.view'];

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
    },
    instance: { api_version: 36, markdown: false },
    serverInfo: { api_version: 36 },
  }),
  canSeeArea: (_user: unknown, area: string) => mockPermissions.includes(area),
  hasUserPermission: (_user: unknown, perm: string) => mockPermissions.includes(perm),
}));

const mockStorage = {
  unstored_count: 1,
  locations: [
    {
      id: 1,
      name: 'Main Garage',
      notes: 'North wall',
      position: 0,
      unit_count: 1,
      tool_count: 2,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
      units: [
        {
          id: 10,
          location_id: 1,
          kind: 'toolbox',
          name: 'Red Chest',
          notes: '',
          columns: 2,
          rows: 2,
          position: 0,
          compartment_count: 1,
          tool_count: 2,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          compartments: [
            {
              id: 20,
              unit_id: 10,
              kind: 'drawer',
              name: 'Sockets',
              notes: '',
              col: 0,
              row: 0,
              col_span: 2,
              row_span: 1,
              tool_count: 1,
              created_at: '2026-12-01T00:00:00Z',
              updated_at: '2026-12-01T00:00:00Z',
            },
          ],
        },
      ],
    },
  ],
};

const mockTool = {
  id: 5,
  name: '3/8 Ratchet',
  category: 'Ratchets',
  power_source: 'manual',
  size_mm: 9.525,
  standard: 'sae',
  brand: 'Hazet',
  model_number: '8816P',
  voltage_v: null,
  material: 'Cr-V',
  notes: 'Fine tooth',
  unit_id: null,
  compartment_id: 20,
  place: {
    location: { id: 1, name: 'Main Garage' },
    unit: { id: 10, kind: 'toolbox', name: 'Red Chest' },
    compartment: { id: 20, kind: 'drawer', name: 'Sockets' },
  },
  status: 'lent',
  status_person: 'Tom',
  status_date: '2026-12-10',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
};

const mockOtherTool = {
  ...mockTool,
  id: 6,
  name: '10 mm Socket',
  size_mm: 10,
  standard: 'metric',
  status: 'available',
  status_person: '',
  status_date: null,
};

const mockCreateLocation = jest.fn().mockResolvedValue({});
const mockPutRepairTools = jest.fn().mockResolvedValue([]);

jest.mock('./hooks', () => ({
  useToolStorage: () => ({
    data: mockStorage,
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useTools: () => ({
    data: [mockTool, mockOtherTool],
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useTool: () => ({
    data: {
      tool: mockTool,
      repairs: [{ id: 77, title: 'Brake job', status: 'in_progress', vehicle_id: 1 }],
    },
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useToolUnit: () => ({
    data: {
      unit: mockStorage.locations[0]!.units[0]!,
      location: { id: 1, name: 'Main Garage' },
      compartments: mockStorage.locations[0]!.units[0]!.compartments,
      tools: [mockOtherTool],
    },
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('./mutations', () => ({
  useCreateToolLocation: () => ({ mutateAsync: mockCreateLocation, isPending: false }),
  useReorderToolLocations: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteTool: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateToolUnit: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteToolUnit: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCreateToolCompartment: () => ({ mutateAsync: jest.fn(), isPending: false }),
  usePutRepairTools: () => ({ mutateAsync: mockPutRepairTools, isPending: false }),
}));

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
  mockCreateLocation.mockClear();
  mockPutRepairTools.mockClear();
  mockParams = { id: '5' };
  mockPermissions = ['tools.view', 'tools.write', 'tools.delete', 'repairs.view'];
});

describe('ToolsIndexScreen', () => {
  it('renders storage locations and unstored count banner', async () => {
    const { getByText, getByTestId } = await render(<ToolsIndexScreen />);
    expect(getByText('Main Garage')).toBeTruthy();
    expect(getByTestId('tools-unstored-banner')).toBeTruthy();
  });

  it('switches to tool search results when typing a query', async () => {
    const { getByTestId, getByText } = await render(<ToolsIndexScreen />);
    await fireEvent.changeText(getByTestId('tools-search-input'), 'ratchet');
    expect(getByText('3/8 Ratchet')).toBeTruthy();
    expect(getByText('10 mm Socket')).toBeTruthy();
  });

  it('hides write actions when user lacks tools.write', async () => {
    mockPermissions = ['tools.view'];
    const { queryByTestId } = await render(<ToolsIndexScreen />);
    expect(queryByTestId('tools-add-tool-button')).toBeNull();
    expect(queryByTestId('tools-add-location-button')).toBeNull();
  });
});

describe('ToolDetailScreen', () => {
  it('displays resolved place, SAE size, specs, and linked repairs', async () => {
    const { getByText } = await render(<ToolDetailScreen />);
    expect(getByText('3/8 Ratchet')).toBeTruthy();
    expect(getByText('Main Garage')).toBeTruthy();
    expect(getByText('Red Chest')).toBeTruthy();
    expect(getByText('Sockets')).toBeTruthy();
    expect(getByText('3/8″')).toBeTruthy();
    expect(getByText('Hazet')).toBeTruthy();
    expect(getByText('Brake job')).toBeTruthy();
  });

  it('hides linked repairs when user lacks repairs.view', async () => {
    mockPermissions = ['tools.view'];
    const { queryByText } = await render(<ToolDetailScreen />);
    expect(queryByText('Brake job')).toBeNull();
  });
});

describe('ToolUnitDetailScreen', () => {
  it('renders unit grid compartments and direct tools', async () => {
    mockParams = { id: '10' };
    const { getByTestId, getByText } = await render(<ToolUnitDetailScreen />);
    expect(getByText('Red Chest')).toBeTruthy();
    expect(getByTestId('grid-compartment-20')).toBeTruthy();
    expect(getByText('10 mm Socket')).toBeTruthy();
  });
});

describe('RepairToolsSection', () => {
  it('lists linked tools and allows adding and removing', async () => {
    const { getByTestId, getByText } = await render(
      <RepairToolsSection
        repairId={77}
        tools={[mockTool]}
        canEdit={true}
        isOffline={false}
      />,
    );

    expect(getByText('3/8 Ratchet')).toBeTruthy();

    await fireEvent.press(getByTestId('repair-tools-toggle-picker'));
    await fireEvent.press(getByTestId('repair-tool-add-6'));
    expect(mockPutRepairTools).toHaveBeenCalledWith([5, 6]);

    await fireEvent.press(getByTestId('repair-tool-remove-5'));
    expect(mockPutRepairTools).toHaveBeenCalledWith([]);
  });
});
