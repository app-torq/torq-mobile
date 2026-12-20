import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import type { FillUp, FillUpSummary } from '@/features/fuel/helpers';
import { createFormatter, defaultPrefs } from '@/lib/format';

import { FuelListContent } from './FuelListContent';

jest.mock('@/auth', () => ({
  useAuth: () => ({ user: null, instance: null, serverInfo: null }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
  }),
}));

const fmt = createFormatter(
  { ...defaultPrefs, volumeUnit: 'l', fuelEconomyUnit: 'l_per_100km' },
  (u) =>
    ({
      l: 'L',
      km: 'km',
      l_per_100km: 'L/100 km',
    })[u as string] ?? u,
);

const sampleItems: FillUp[] = [
  {
    id: 2,
    vehicle_id: 1,
    fill_date: '2026-11-10',
    odometer_km: 15600,
    volume_ml: 42000,
    price_per_l_cents: 179.9,
    total_cost_cents: 7556,
    full_tank: true,
    missed_previous: false,
    notes: 'Highway trip',
    economy_distance_km: 600,
    economy_volume_ml: 42000,
    created_at: '2026-11-10T10:00:00Z',
    updated_at: '2026-11-10T10:00:00Z',
  },
  {
    id: 1,
    vehicle_id: 1,
    fill_date: '2026-11-01',
    odometer_km: 15000,
    volume_ml: 38000,
    price_per_l_cents: 175.0,
    total_cost_cents: 6650,
    full_tank: false,
    missed_previous: true,
    notes: '',
    economy_distance_km: null,
    economy_volume_ml: null,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
  },
];

const sampleSummary: FillUpSummary = {
  count: 2,
  total_volume_ml: 80000,
  total_cost_cents: 14206,
  measured_distance_km: 600,
  measured_volume_ml: 42000,
};

describe('FuelListContent', () => {
  it('renders summary, fill-up list, markers, and write controls when fuel logging is on', async () => {
    const onToggleFuelLogging = jest.fn();
    const onAdd = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    const { getByTestId, getByText, queryByTestId } = await render(
      <FuelListContent
        items={sampleItems}
        summary={sampleSummary}
        hasOdometer
        distanceUnit="km"
        fuelLogging
        canManageFuelLogging
        canWrite
        canDelete
        showCosts
        showNotes
        isOffline={false}
        isTogglingLogging={false}
        fmt={fmt}
        onToggleFuelLogging={onToggleFuelLogging}
        onAdd={onAdd}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(queryByTestId('fuel-logging-off-notice')).toBeNull();
    expect(getByTestId('fuel-summary-economy').props.children).toBe('7.0 L/100 km');
    expect(getByTestId('fuel-summary-volume').props.children).toBe('80 L');
    expect(getByTestId('fuel-summary-distance').props.children).toBe('600 km');
    expect(getByText('fuel.markers.partial')).toBeTruthy();
    expect(getByText('fuel.markers.missedPrevious')).toBeTruthy();

    await fireEvent.press(getByTestId('fuel-add-button'));
    expect(onAdd).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('fill-up-edit-2'));
    expect(onEdit).toHaveBeenCalledWith(sampleItems[0]);

    await fireEvent.press(getByTestId('fill-up-delete-2'));
    expect(onDelete).toHaveBeenCalledWith(sampleItems[0]);

    fireEvent(getByTestId('fuel-logging-switch'), 'valueChange', false);
    expect(onToggleFuelLogging).toHaveBeenCalledWith(false);
  });

  it('keeps fill-ups readable and disables writes when fuel logging is off', async () => {
    const { getByTestId, queryByTestId } = await render(
      <FuelListContent
        items={sampleItems}
        summary={sampleSummary}
        hasOdometer
        distanceUnit="km"
        fuelLogging={false}
        canManageFuelLogging={false}
        canWrite
        canDelete
        showCosts={false}
        showNotes={false}
        isOffline={false}
        isTogglingLogging={false}
        fmt={fmt}
        onToggleFuelLogging={jest.fn()}
        onAdd={jest.fn()}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(queryByTestId('fuel-logging-switch')).toBeNull();
    expect(getByTestId('fuel-logging-off-notice')).toBeTruthy();
    expect(queryByTestId('fuel-add-button')).toBeNull();
    expect(queryByTestId('fill-up-edit-2')).toBeNull();
    expect(queryByTestId('fill-up-delete-2')).toBeNull();
    expect(queryByTestId('fuel-summary-cost')).toBeNull();
    expect(getByTestId('fill-up-card-2')).toBeTruthy();
    expect(getByTestId('fill-up-card-1')).toBeTruthy();
  });
});
