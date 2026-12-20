import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import type { FillUp } from '@/features/fuel/helpers';
import { createFormatter, defaultPrefs, type FormatPrefs } from '@/lib/format';

import { FillUpForm } from './FillUpForm';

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

const metricPrefs: FormatPrefs = {
  ...defaultPrefs,
  volumeUnit: 'l',
  fuelEconomyUnit: 'l_per_100km',
};
const usPrefs: FormatPrefs = {
  ...defaultPrefs,
  currencyCode: 'USD',
  volumeUnit: 'qt',
  fuelEconomyUnit: 'mpg_us',
};

const fmtMetric = createFormatter(metricPrefs, (u) => u);
const fmtUs = createFormatter(usPrefs, (u) => u);

function makeFillUp(overrides: Partial<FillUp> = {}): FillUp {
  return {
    id: 42,
    vehicle_id: 7,
    fill_date: '2026-10-15',
    odometer_km: 15000,
    volume_ml: 40000,
    price_per_l_cents: 179.9,
    total_cost_cents: 7196,
    full_tank: true,
    missed_previous: false,
    notes: 'Super E5',
    economy_distance_km: 550,
    economy_volume_ml: 40000,
    created_at: '2026-10-15T10:00:00Z',
    updated_at: '2026-10-15T10:00:00Z',
    ...overrides,
  };
}

describe('FillUpForm', () => {
  it('preserves untouched converted metric fields when saving an existing fill-up in US units', async () => {
    const onSubmit = jest.fn();
    const { getByTestId } = await render(
      <FillUpForm
        fillUp={makeFillUp()}
        hasOdometer
        currentOdometerKm={15000}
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

    await fireEvent.press(getByTestId('fill-up-save-button'));

    expect(onSubmit).toHaveBeenCalledWith({
      fill_date: '2026-10-15',
      odometer_km: 15000,
      volume_ml: 40000,
      price_per_l_cents: 179.9,
      total_cost_cents: 7196,
      full_tank: true,
      missed_previous: false,
      notes: 'Super E5',
    });
  });

  it('derives total in the UI from price and sends only price_per_l_cents to the server', async () => {
    const onSubmit = jest.fn();
    const { getByTestId } = await render(
      <FillUpForm
        hasOdometer
        currentOdometerKm={12000}
        distanceUnit="km"
        prefs={metricPrefs}
        fmt={fmtMetric}
        showCosts
        showNotes
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.changeText(getByTestId('fill-up-date-input'), '2026-11-01');
    await fireEvent.changeText(getByTestId('fill-up-odometer-input'), '12500');
    await fireEvent.changeText(getByTestId('fill-up-volume-input'), '40');
    await fireEvent.changeText(getByTestId('fill-up-price-input'), '1.80');

    expect(getByTestId('fill-up-total-input').props.value).toBe('72');

    await fireEvent.press(getByTestId('fill-up-save-button'));

    expect(onSubmit).toHaveBeenCalledWith({
      fill_date: '2026-11-01',
      odometer_km: 12500,
      volume_ml: 40000,
      price_per_l_cents: 180,
      total_cost_cents: null,
      full_tank: true,
      missed_previous: false,
      notes: '',
    });
  });

  it('derives price in the UI from total and sends only total_cost_cents to the server', async () => {
    const onSubmit = jest.fn();
    const { getByTestId } = await render(
      <FillUpForm
        hasOdometer
        currentOdometerKm={12000}
        distanceUnit="km"
        prefs={metricPrefs}
        fmt={fmtMetric}
        showCosts
        showNotes
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.changeText(getByTestId('fill-up-date-input'), '2026-11-02');
    await fireEvent.changeText(getByTestId('fill-up-volume-input'), '40');
    await fireEvent.changeText(getByTestId('fill-up-total-input'), '70');

    expect(getByTestId('fill-up-price-input').props.value).toBe('1.75');

    await fireEvent.press(getByTestId('fill-up-save-button'));

    expect(onSubmit).toHaveBeenCalledWith({
      fill_date: '2026-11-02',
      odometer_km: null,
      volume_ml: 40000,
      price_per_l_cents: null,
      total_cost_cents: 7000,
      full_tank: true,
      missed_previous: false,
      notes: '',
    });
  });

  it('hides odometer, cost, and notes fields when disabled and omits hidden fields from payload', async () => {
    const onSubmit = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <FillUpForm
        hasOdometer={false}
        currentOdometerKm={0}
        distanceUnit="km"
        prefs={metricPrefs}
        fmt={fmtMetric}
        showCosts={false}
        showNotes={false}
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    expect(queryByTestId('fill-up-odometer-input')).toBeNull();
    expect(queryByTestId('fill-up-price-input')).toBeNull();
    expect(queryByTestId('fill-up-total-input')).toBeNull();
    expect(queryByTestId('fill-up-notes-input')).toBeNull();

    await fireEvent.changeText(getByTestId('fill-up-date-input'), '2026-11-03');
    await fireEvent.changeText(getByTestId('fill-up-volume-input'), '25.5');
    await fireEvent.press(getByTestId('fill-up-save-button'));

    expect(onSubmit).toHaveBeenCalledWith({
      fill_date: '2026-11-03',
      odometer_km: null,
      volume_ml: 25500,
      full_tank: true,
      missed_previous: false,
    });
  });

  it('validates required fuel volume', async () => {
    const onSubmit = jest.fn();
    const { getByTestId, getByText } = await render(
      <FillUpForm
        hasOdometer
        currentOdometerKm={1000}
        distanceUnit="km"
        prefs={metricPrefs}
        fmt={fmtMetric}
        showCosts
        showNotes
        isOffline={false}
        isSaving={false}
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.press(getByTestId('fill-up-save-button'));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(getByText('fuel.validation.volumeRequired')).toBeTruthy();
  });
});
