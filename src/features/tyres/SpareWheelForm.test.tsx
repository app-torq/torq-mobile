import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import type { TyreSpareWheel } from '@/features/tyres/helpers';
import { createFormatter, defaultPrefs, type FormatPrefs } from '@/lib/format';

import { SpareWheelForm } from './SpareWheelForm';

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

const usPrefs: FormatPrefs = {
  ...defaultPrefs,
  pressureUnit: 'psi',
  lengthUnit: 'in',
};
const fmtUs = createFormatter(usPrefs, (u) => u);

function makeSpaceSaver(overrides: Partial<TyreSpareWheel> = {}): TyreSpareWheel {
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
    pressure_bar: 4.1369,
    max_speed_kmh: 80,
    purchase_date: '2024-03-01',
    purchase_cost_cents: 18500,
    last_checked_on: '2026-09-15',
    notes: 'Stored in trunk',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2026-09-15T00:00:00Z',
    ...overrides,
  };
}

describe('SpareWheelForm', () => {
  it('preserves untouched converted metric fields when saving an existing spare wheel', async () => {
    const onSubmit = jest.fn();
    const { getByTestId } = await render(
      <SpareWheelForm
        spareWheel={makeSpaceSaver()}
        distanceUnit="mi"
        prefs={usPrefs}
        fmt={fmtUs}
        showCosts
        showNotes
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.press(getByTestId('spare-wheel-save-button'));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'space_saver',
        tread_mm: 5.5,
        pressure_bar: 4.1369,
        max_speed_kmh: 80,
        purchase_cost_cents: 18500,
        notes: 'Stored in trunk',
      }),
    );
  });

  it('converts edited max speed from mph to km/h and omits cost/notes when hidden', async () => {
    const onSubmit = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <SpareWheelForm
        spareWheel={makeSpaceSaver()}
        distanceUnit="mi"
        prefs={usPrefs}
        fmt={fmtUs}
        showCosts={false}
        showNotes={false}
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    expect(queryByTestId('spare-wheel-purchase-cost-input')).toBeNull();
    expect(queryByTestId('spare-wheel-notes-input')).toBeNull();

    await fireEvent.changeText(getByTestId('spare-wheel-max-speed-input'), '55');
    await fireEvent.press(getByTestId('spare-wheel-save-button'));

    const payload = onSubmit.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.max_speed_kmh).toBe(89);
    expect('purchase_cost_cents' in payload).toBe(false);
    expect('notes' in payload).toBe(false);
  });

  it('hides and clears tyre fields when kind is none', async () => {
    const onSubmit = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <SpareWheelForm
        spareWheel={makeSpaceSaver({ kind: 'none', notes: 'Repair kit' })}
        distanceUnit="km"
        prefs={defaultPrefs}
        fmt={createFormatter(defaultPrefs, (u) => u)}
        showCosts
        showNotes
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    expect(queryByTestId('spare-wheel-brand-input')).toBeNull();
    expect(queryByTestId('spare-wheel-max-speed-input')).toBeNull();

    await fireEvent.press(getByTestId('spare-wheel-save-button'));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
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
        notes: 'Repair kit',
      }),
    );
  });
});
