import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { ServicePlanCard } from './ServicePlanCard';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
  }),
}));

jest.mock('@/auth', () => ({
  useAuth: () => ({
    user: { role: 'owner', permissions: ['reminders.view', 'service_logs.view'] },
    instance: { api_version: 31 },
    serverInfo: null,
  }),
  canSeeArea: () => true,
}));

jest.mock('@/features/read/hooks', () => ({
  useServiceCategories: () => ({
    data: [{ id: 1, name: 'Engine Oil', builtin_key: 'engine_oil', archived: false }],
  }),
  useServicePlan: () => ({
    isPending: false,
    isError: false,
    data: [
      {
        id: 10,
        service_category_id: 1,
        interval_km: 15000,
        interval_months: 12,
        interval_hours: null,
        note: 'Check drain plug washer',
        category_applies: true,
        reminder: null,
        parts: {
          brand: 'Castrol',
          specification: '5W-30',
          quantity_ml: 4500,
          quantity_unit: 'L',
          oem_part_number: '04E115561H',
          aftermarket_part_number: '',
        },
        last_done: {
          service_log_id: 99,
          date: '2026-01-15',
          odometer_km: 50000,
          hours: null,
        },
        next_due: {
          odometer_km: 65000,
          date: '2027-01-15',
          hours: null,
          remaining_km: 800,
          remaining_days: 30,
          remaining_hours: null,
          state: 'due_soon',
        },
      },
    ],
  }),
}));

describe('ServicePlanCard', () => {
  beforeEach(() => {
    mockPush.mockReset();
  });

  it('expands to show plan items, parts, last done link, and due status', async () => {
    const { getByTestId, queryByTestId, getByText } = await render(
      <ServicePlanCard vehicleId={1} unit="km" />,
    );

    expect(queryByTestId('service-plan-items')).toBeNull();
    await fireEvent.press(getByTestId('service-plan-toggle'));

    expect(getByTestId('service-plan-items')).toBeTruthy();
    expect(getByText(/Castrol · 5W-30 .* 04E115561H/)).toBeTruthy();
    expect(getByText('Check drain plug washer')).toBeTruthy();

    await fireEvent.press(getByTestId('service-plan-last-done-10'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/service-logs/[id]',
      params: { id: '99' },
    });
  });
});
