import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import type { TyreSpareWheel } from '@/features/tyres/helpers';
import { createFormatter, defaultPrefs } from '@/lib/format';

import { SpareWheelCard } from './SpareWheelCard';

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

const fmt = createFormatter(defaultPrefs, (u) => u);

function makeSpare(overrides: Partial<TyreSpareWheel> = {}): TyreSpareWheel {
  return {
    id: 1,
    vehicle_id: 7,
    kind: 'space_saver',
    brand: 'Continental',
    model: 'CST17',
    size: 'T125/80 R17',
    dot: '2423',
    tread_mm: 5.5,
    wheel_type: 'steel',
    wheel_size: '4Jx17 ET35',
    location: 'trunk',
    pressure_bar: 4.2,
    max_speed_kmh: 80,
    purchase_date: '2024-03-01',
    purchase_cost_cents: 18500,
    last_checked_on: '2026-09-15',
    notes: 'Check pressure before road trips',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2026-09-15T00:00:00Z',
    ...overrides,
  };
}

describe('SpareWheelCard', () => {
  it('renders empty state and respects write permission', async () => {
    const onEdit = jest.fn();
    const { getByTestId, queryByTestId, rerender } = await render(
      <SpareWheelCard
        spareWheel={null}
        distanceUnit="km"
        fmt={fmt}
        showCosts
        showNotes
        canWrite
        canDelete
        isOffline={false}
        onEdit={onEdit}
        onDelete={jest.fn()}
      />,
    );

    await fireEvent.press(getByTestId('spare-wheel-add-button'));
    expect(onEdit).toHaveBeenCalledTimes(1);

    await rerender(
      <SpareWheelCard
        spareWheel={null}
        distanceUnit="km"
        fmt={fmt}
        showCosts
        showNotes
        canWrite={false}
        canDelete={false}
        isOffline={false}
        onEdit={onEdit}
        onDelete={jest.fn()}
      />,
    );
    expect(queryByTestId('spare-wheel-add-button')).toBeNull();
  });

  it('shows space-saver details with unit-converted max speed and respects costs/notes permissions', async () => {
    const onDelete = jest.fn();
    const { getByText, queryByText, getByTestId, rerender } = await render(
      <SpareWheelCard
        spareWheel={makeSpare()}
        distanceUnit="mi"
        fmt={fmt}
        showCosts
        showNotes
        canWrite
        canDelete
        isOffline={false}
        onEdit={jest.fn()}
        onDelete={onDelete}
      />,
    );

    expect(getByText('tyres.spare.kinds.space_saver')).toBeTruthy();
    expect(getByText('tyres.spare.maxSpeedValue:{"speed":"50 mph"}')).toBeTruthy();
    expect(getByText('Continental CST17 · T125/80 R17')).toBeTruthy();
    expect(getByText(/tyres\.spare\.fields\.purchaseCost/)).toBeTruthy();
    expect(getByText('Check pressure before road trips')).toBeTruthy();

    await fireEvent.press(getByTestId('spare-wheel-delete-button'));
    expect(onDelete).toHaveBeenCalledTimes(1);

    await rerender(
      <SpareWheelCard
        spareWheel={makeSpare()}
        distanceUnit="mi"
        fmt={fmt}
        showCosts={false}
        showNotes={false}
        canWrite={false}
        canDelete={false}
        isOffline={false}
        onEdit={jest.fn()}
        onDelete={onDelete}
      />,
    );

    expect(queryByText(/tyres\.spare\.fields\.purchaseCost/)).toBeNull();
    expect(queryByText('Check pressure before road trips')).toBeNull();
  });

  it('renders kind none without tyre fields', async () => {
    const { getByText, queryByText } = await render(
      <SpareWheelCard
        spareWheel={makeSpare({
          kind: 'none',
          brand: '',
          model: '',
          size: '',
          dot: '',
          tread_mm: null,
          wheel_type: null,
          wheel_size: '',
          location: null,
          pressure_bar: null,
          max_speed_kmh: null,
          notes: 'Sealant expires 2028',
        })}
        distanceUnit="km"
        fmt={fmt}
        showCosts
        showNotes
        canWrite
        canDelete={false}
        isOffline={false}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(getByText('tyres.spare.noneLine')).toBeTruthy();
    expect(queryByText(/maxSpeedValue/)).toBeNull();
    expect(getByText('Sealant expires 2028')).toBeTruthy();
  });
});
