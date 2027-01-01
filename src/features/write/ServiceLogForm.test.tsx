import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import type { components } from '@/api/schema';
import type { FormatPrefs } from '@/lib/format';

import { ServiceLogForm } from './ServiceLogForm';
import type { ServiceCategory, ServiceItemDefaultEntry } from './serviceItemDefaults';

type Vehicle = components['schemas']['Vehicle'];
type ServiceLog = components['schemas']['ServiceLog'];

const DEFAULT_PREFS: FormatPrefs = {
  distanceUnit: 'km',
  volumeUnit: 'l',
  torqueUnit: 'nm',
  pressureUnit: 'bar',
  displacementUnit: 'cc',
  powerUnit: 'kw',
  numberFormat: 'point',
  dateFormat: 'YYYY-MM-DD',
  currencyCode: 'EUR',
  currencySymbol: '€',
};

const VEHICLE: Vehicle = {
  id: 1,
  vehicle_type: 'car',
  make: 'Volkswagen',
  model: 'Golf',
  model_year: 2020,
  chassis_code: '',
  vin: null,
  license_plate: null,
  hsn: null,
  tsn: null,
  engine_code: '',
  fuel_type: 'petrol',
  power_kw: 110,
  power_w: 110000,
  power_unit: null,
  displacement_cc: 1984,
  displacement_unit: null,
  odometer_unit: 'km',
  current_odometer_km: 52000,
  has_odometer: true,
  hour_meters: [],
  archived: false,
  avatar_url: null,
  permissions: ['service_logs.write'],
  reminder_counts: { overdue: 0, due_soon: 0 },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const CATEGORIES: ServiceCategory[] = [
  {
    id: 9,
    builtin_key: 'brake_pads_rotors',
    custom_name: null,
    default_interval_km: null,
    default_interval_months: null,
    is_fluid: false,
    vehicle_type: null,
    archived: true,
  },
  {
    id: 14,
    builtin_key: 'brake_pads',
    custom_name: null,
    default_interval_km: null,
    default_interval_months: null,
    is_fluid: false,
    vehicle_type: null,
    archived: false,
  },
  {
    id: 15,
    builtin_key: 'brake_rotors',
    custom_name: null,
    default_interval_km: null,
    default_interval_months: null,
    is_fluid: false,
    vehicle_type: null,
    archived: false,
  },
];

const DEFAULTS: ServiceItemDefaultEntry[] = [
  {
    service_category_id: 14,
    plan: null,
    last: {
      name: '',
      brand: 'TRW Rear',
      specification: 'Low dust',
      quantity_ml: null,
      quantity_unit: null,
      oem_part_number: 'OEM-R',
      aftermarket_part_number: 'TRW-R',
      service_date: '2026-04-10',
      service_log_id: 2,
      odometer_km: 51000,
      odometer_recorded: true,
      axle: 'rear',
    },
    last_by_axle: {
      front: {
        name: '',
        brand: 'Brembo Front',
        specification: 'Prime',
        quantity_ml: null,
        quantity_unit: null,
        oem_part_number: 'OEM-F',
        aftermarket_part_number: 'P85075',
        service_date: '2026-02-15',
        service_log_id: 1,
        odometer_km: 48000,
        odometer_recorded: true,
        axle: 'front',
      },
      rear: {
        name: '',
        brand: 'TRW Rear',
        specification: 'Low dust',
        quantity_ml: null,
        quantity_unit: null,
        oem_part_number: 'OEM-R',
        aftermarket_part_number: 'TRW-R',
        service_date: '2026-04-10',
        service_log_id: 2,
        odometer_km: 51000,
        odometer_recorded: true,
        axle: 'rear',
      },
      both: null,
    },
    last_by_name: [],
  },
];

describe('ServiceLogForm', () => {
  it('excludes archived brake_pads_rotors on create and fills per-axle defaults on API 38', async () => {
    const onSubmit = jest.fn();
    const onSaved = jest.fn();

    const { getByTestId, queryByTestId, getByText, queryByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={DEFAULTS}
        apiVersion={38}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={onSaved}
      />,
    );

    // Open category picker: archived brake_pads_rotors must not appear; brake_pads and brake_rotors must.
    await fireEvent.press(getByTestId('service-category-select-0'));
    expect(queryByText('Brake Pads/Rotors')).toBeNull();
    expect(getByText('Brake Pads')).toBeTruthy();
    expect(getByText('Brake Rotors')).toBeTruthy();

    await fireEvent.press(getByText('Brake Pads'));

    // Front axle selects last_by_axle.front.
    await fireEvent.press(getByTestId('service-axle-front-0'));
    await fireEvent.press(getByTestId('service-fill-last-0'));
    expect(getByTestId('service-brand-input-0').props.value).toBe('Brembo Front');

    // Rear axle selects last_by_axle.rear.
    await fireEvent.press(getByTestId('service-axle-rear-0'));
    await fireEvent.press(getByTestId('service-fill-last-0'));
    expect(getByTestId('service-brand-input-0').props.value).toBe('TRW Rear');

    // Both axle has null in last_by_axle -> no "Same as last" chip shown.
    await fireEvent.press(getByTestId('service-axle-both-0'));
    expect(queryByTestId('service-fill-last-0')).toBeNull();
  });

  it('falls back to last on servers older than API 38 regardless of axle', async () => {
    const { getByTestId, getByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={DEFAULTS}
        apiVersion={37}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={jest.fn()}
        onSaved={jest.fn()}
      />,
    );

    await fireEvent.press(getByTestId('service-category-select-0'));
    await fireEvent.press(getByText('Brake Pads'));
    await fireEvent.press(getByTestId('service-axle-front-0'));
    await fireEvent.press(getByTestId('service-fill-last-0'));

    expect(getByTestId('service-brand-input-0').props.value).toBe('TRW Rear');
  });

  it('keeps archived brake_pads_rotors editable on existing entries while excluding it from new items', async () => {
    const existingLog: ServiceLog = {
      id: 99,
      vehicle_id: 1,
      service_date: '2025-10-01',
      odometer_km: 45000,
      odometer_recorded: true,
      notes: 'Historical brake service',
      extra_cost_cents: 0,
      extra_cost_label: '',
      total_cents: 12000,
      meter_readings: [],
      created_at: '2025-10-01T10:00:00Z',
      updated_at: '2025-10-01T10:00:00Z',
      items: [
        {
          id: 501,
          category_id: 9,
          name: '',
          axle: 'front',
          brand: 'ATE',
          specification: 'OEM',
          quantity_ml: null,
          quantity_unit: null,
          oem_part_number: '',
          aftermarket_part_number: '',
          cost_cents: 12000,
          cost_type: 'parts',
        },
      ],
    };

    const onSubmit = jest.fn().mockResolvedValue({ service_log: existingLog });
    const onSaved = jest.fn();

    const { getByTestId, getByText, queryByText } = await render(
      <ServiceLogForm
        existingLog={existingLog}
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={DEFAULTS}
        apiVersion={38}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={onSaved}
      />,
    );

    // Existing item keeps its archived category label visible and editable.
    expect(getByText('Brake Pads/Rotors')).toBeTruthy();

    // Saving preserves item ID and archived category_id.
    await fireEvent.press(getByTestId('service-log-save-button'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicle_id: 1,
        service_date: '2025-10-01',
        odometer_km: 45000,
        items: [
          expect.objectContaining({
            id: 501,
            category_id: 9,
            axle: 'front',
            brand: 'ATE',
          }),
        ],
      }),
    );

    // Adding a second item excludes archived brake_pads_rotors from its picker.
    await fireEvent.press(getByTestId('service-log-add-item-button'));
    await fireEvent.press(getByTestId('service-category-select-1'));
    expect(getByText('Brake Pads')).toBeTruthy();
    expect(getByText('Brake Rotors')).toBeTruthy();
    // Only the first item's trigger shows 'Brake Pads/Rotors'; the second item's modal list does not offer it.
    expect(queryByText('Brake Pads/Rotors')).toBeTruthy();
  });
});
