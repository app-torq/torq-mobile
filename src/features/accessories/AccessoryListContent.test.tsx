import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { OfflineProvider } from '@/api/OfflineContext';

import { AccessoryListContent } from './AccessoryListContent';
import type { Accessory } from './helpers';

jest.mock('@/auth', () => ({
  useAuth: () => ({
    user: {
      locale: 'en',
      date_format: 'YYYY-MM-DD',
      number_format: 'point',
      currency_code: 'EUR',
      currency_symbol: '€',
      distance_unit: 'km',
      volume_unit: 'l',
      torque_unit: 'nm',
      pressure_unit: 'bar',
      displacement_unit: 'cc',
      power_unit: 'kw',
      length_unit: 'mm',
    },
  }),
}));

function makeAccessory(overrides: Partial<Accessory> = {}): Accessory {
  return {
    id: 1,
    vehicle_id: 10,
    name: 'Roof box',
    manufacturer: 'Thule',
    model: 'Motion XT',
    part_number: '629801',
    supplier: 'RoofShop',
    purchased_on: '2025-03-01',
    installed_on: '2025-03-10',
    removed_on: null,
    warranty_until: '2027-03-01',
    warranty_expired: false,
    installed_odometer_km: 42000,
    installed_hours: null,
    part_cost_cents: 59900,
    installation_cost_cents: 0,
    total_cents: 59900,
    refund_cents: null,
    removed_odometer_km: null,
    removed_hours: null,
    notes: 'Fits on aero bars',
    created_at: '2025-03-10T10:00:00Z',
    updated_at: '2025-03-10T10:00:00Z',
    ...overrides,
  };
}

const fittedItem = makeAccessory({ id: 1, vehicle_id: 10, name: 'Roof box' });
const removedItem = makeAccessory({
  id: 2,
  vehicle_id: 20,
  name: 'Dashcam',
  manufacturer: 'Viofo',
  model: 'A119',
  part_number: '',
  installed_on: '2024-01-15',
  removed_on: '2025-02-20',
  warranty_until: '2025-01-15',
  warranty_expired: true,
  total_cents: 12000,
});

describe('AccessoryListContent', () => {
  it('renders fitted and removed accessories with vehicle labels and filters them', async () => {
    const onPressAccessory = jest.fn();
    const vehiclesById = new Map([
      [10, { id: 10, make: 'VW', model: 'Golf', model_year: 2021 }],
      [20, { id: 20, make: 'BMW', model: 'R1250GS', model_year: 2022 }],
    ]);

    const { getByTestId, queryByTestId, getByText } = await render(
      <OfflineProvider>
        <AccessoryListContent
          items={[fittedItem, removedItem]}
          totalCents={71900}
          isPending={false}
          isRefetching={false}
          isError={false}
          error={null}
          onRefresh={jest.fn()}
          onPressAccessory={onPressAccessory}
          showCosts
          vehiclesById={vehiclesById}
        />
      </OfflineProvider>,
    );

    expect(getByTestId('accessory-card-1')).toBeTruthy();
    expect(getByTestId('accessory-card-2')).toBeTruthy();
    expect(getByTestId('accessories-total-cost-card')).toBeTruthy();
    expect(getByText(/VW Golf/)).toBeTruthy();
    expect(getByText(/BMW R1250GS/)).toBeTruthy();

    await fireEvent.press(getByTestId('accessories-filter-fitted'));
    expect(getByTestId('accessory-card-1')).toBeTruthy();
    expect(queryByTestId('accessory-card-2')).toBeNull();

    await fireEvent.press(getByTestId('accessories-filter-removed'));
    expect(queryByTestId('accessory-card-1')).toBeNull();
    expect(getByTestId('accessory-card-2')).toBeTruthy();

    await fireEvent.press(getByTestId('accessory-card-2'));
    expect(onPressAccessory).toHaveBeenCalledWith(removedItem);
  });

  it('hides costs when showCosts is false', async () => {
    const { queryByTestId, queryByText } = await render(
      <OfflineProvider>
        <AccessoryListContent
          items={[fittedItem]}
          totalCents={59900}
          isPending={false}
          isRefetching={false}
          isError={false}
          error={null}
          onRefresh={jest.fn()}
          onPressAccessory={jest.fn()}
          showCosts={false}
        />
      </OfflineProvider>,
    );

    expect(queryByTestId('accessories-total-cost-card')).toBeNull();
    expect(queryByText(/599/)).toBeNull();
  });
});
