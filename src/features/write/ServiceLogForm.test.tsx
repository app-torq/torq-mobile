import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';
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
    id: 1,
    builtin_key: 'oil_change',
    custom_name: null,
    default_interval_km: 15000,
    default_interval_months: 12,
    is_fluid: true,
    vehicle_type: null,
    archived: false,
  },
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

  it('hides item name input and omits name from payload on servers older than API 39', async () => {
    const onSubmit = jest.fn().mockResolvedValue({
      service_log: {
        id: 100,
        vehicle_id: 1,
        service_date: '2026-05-01',
        odometer_km: 52000,
        odometer_recorded: true,
        notes: '',
        extra_cost_cents: 0,
        extra_cost_label: '',
        total_cents: 0,
        meter_readings: [],
        created_at: '2026-05-01T10:00:00Z',
        updated_at: '2026-05-01T10:00:00Z',
        items: [],
      },
    });

    const { getByTestId, queryByTestId, getByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={DEFAULTS}
        apiVersion={38}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={jest.fn()}
      />,
    );

    expect(queryByTestId('service-name-input-0')).toBeNull();

    await fireEvent.press(getByTestId('service-category-select-0'));
    await fireEvent.press(getByText('Oil change'));
    await fireEvent.press(getByTestId('service-log-save-button'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const submittedItem = onSubmit.mock.calls[0][0].items[0];
    expect(submittedItem).not.toHaveProperty('name');
  });

  it('allows multiple named items in one category on API 39+ and rejects case-insensitive duplicates', async () => {
    const onSubmit = jest.fn().mockResolvedValue({
      service_log: {
        id: 101,
        vehicle_id: 1,
        service_date: '2026-05-01',
        odometer_km: 52000,
        odometer_recorded: true,
        notes: '',
        extra_cost_cents: 0,
        extra_cost_label: '',
        total_cents: 0,
        meter_readings: [],
        created_at: '2026-05-01T10:00:00Z',
        updated_at: '2026-05-01T10:00:00Z',
        items: [],
      },
    });

    const { getByTestId, getAllByText, getByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={[]}
        apiVersion={39}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={jest.fn()}
      />,
    );

    // First item: Engine Oil & Filter -> "Oil"
    await fireEvent.press(getByTestId('service-category-select-0'));
    await fireEvent.press(getByText('Oil change'));
    await fireEvent.changeText(getByTestId('service-name-input-0'), '  Oil  ');

    // Second item: same category with same name (different case) -> blocked client-side.
    await fireEvent.press(getByTestId('service-log-add-item-button'));
    await fireEvent.press(getByTestId('service-category-select-1'));
    const engineOilOptions = getAllByText('Oil change');
    await fireEvent.press(engineOilOptions[engineOilOptions.length - 1]!);
    await fireEvent.changeText(getByTestId('service-name-input-1'), 'oil');

    await fireEvent.press(getByTestId('service-log-save-button'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      getAllByText(
        'Another item of this category has this name. Give each one its own name.',
      ).length,
    ).toBeGreaterThanOrEqual(1);

    // Giving the second item a distinct name allows submission with trimmed names.
    await fireEvent.changeText(getByTestId('service-name-input-1'), '  Oil filter ');
    await fireEvent.press(getByTestId('service-log-save-button'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].items).toEqual([
      expect.objectContaining({ category_id: 1, name: 'Oil' }),
      expect.objectContaining({ category_id: 1, name: 'Oil filter' }),
    ]);
  });

  it('preserves untouched item names and sends empty string when cleared on edit (API 39+)', async () => {
    const existingLog: ServiceLog = {
      id: 102,
      vehicle_id: 1,
      service_date: '2026-04-01',
      odometer_km: 51000,
      odometer_recorded: true,
      notes: '',
      extra_cost_cents: 0,
      extra_cost_label: '',
      total_cents: 0,
      meter_readings: [],
      created_at: '2026-04-01T10:00:00Z',
      updated_at: '2026-04-01T10:00:00Z',
      items: [
        {
          id: 601,
          category_id: 1,
          name: 'Oil',
          axle: null,
          brand: 'Castrol',
          specification: '5W-30',
          quantity_ml: 5000,
          quantity_unit: 'L',
          oem_part_number: '',
          aftermarket_part_number: '',
          cost_cents: null,
          cost_type: 'fluids',
        },
        {
          id: 602,
          category_id: 1,
          name: 'Oil filter',
          axle: null,
          brand: 'Mann',
          specification: '',
          quantity_ml: null,
          quantity_unit: null,
          oem_part_number: '',
          aftermarket_part_number: 'HU 816 x',
          cost_cents: null,
          cost_type: 'parts',
        },
      ],
    };

    const onSubmit = jest.fn().mockResolvedValue({ service_log: existingLog });

    const { getByTestId } = await render(
      <ServiceLogForm
        existingLog={existingLog}
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={[]}
        apiVersion={39}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={jest.fn()}
      />,
    );

    expect(getByTestId('service-name-input-0').props.value).toBe('Oil');
    expect(getByTestId('service-name-input-1').props.value).toBe('Oil filter');

    // Clear the second item's name, leave the first untouched.
    await fireEvent.changeText(getByTestId('service-name-input-1'), '');
    await fireEvent.press(getByTestId('service-log-save-button'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].items).toEqual([
      expect.objectContaining({ id: 601, category_id: 1, name: 'Oil' }),
      expect.objectContaining({ id: 602, category_id: 1, name: '' }),
    ]);
  });

  it('offers quick-fill from last_by_name and matches typed names case-insensitively on API 39+', async () => {
    const oilDefaults: ServiceItemDefaultEntry[] = [
      {
        service_category_id: 1,
        plan: null,
        last: {
          name: 'Oil',
          brand: 'Castrol',
          specification: '5W-30',
          quantity_ml: 5000,
          quantity_unit: 'L',
          oem_part_number: '',
          aftermarket_part_number: '',
          service_date: '2026-04-10',
          service_log_id: 5,
          odometer_km: 50000,
          odometer_recorded: true,
          axle: null,
        },
        last_by_axle: { front: null, rear: null, both: null },
        last_by_name: [
          {
            name: 'Oil filter',
            brand: 'Mann',
            specification: '',
            quantity_ml: null,
            quantity_unit: null,
            oem_part_number: 'OEM-FILTER',
            aftermarket_part_number: 'HU 816 x',
            service_date: '2026-04-10',
            service_log_id: 5,
            odometer_km: 50000,
            odometer_recorded: true,
            axle: null,
          },
          {
            name: 'Oil',
            brand: 'Castrol',
            specification: '5W-30',
            quantity_ml: 5000,
            quantity_unit: 'L',
            oem_part_number: '',
            aftermarket_part_number: '',
            service_date: '2026-04-10',
            service_log_id: 5,
            odometer_km: 50000,
            odometer_recorded: true,
            axle: null,
          },
        ],
      },
    ];

    const { getByTestId, queryByTestId, getByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={oilDefaults}
        apiVersion={39}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={jest.fn()}
        onSaved={jest.fn()}
      />,
    );

    await fireEvent.press(getByTestId('service-category-select-0'));
    await fireEvent.press(getByText('Oil change'));

    // Quick-fill chip sets both name and parts from last_by_name.
    await fireEvent.press(getByTestId('service-named-default-0-0'));
    expect(getByTestId('service-name-input-0').props.value).toBe('Oil filter');
    expect(getByTestId('service-brand-input-0').props.value).toBe('Mann');

    // Typing another previously used name case-insensitively lets "Same as last" fill from it.
    await fireEvent.changeText(getByTestId('service-name-input-0'), 'oil');
    await fireEvent.press(getByTestId('service-fill-last-0'));
    expect(getByTestId('service-brand-input-0').props.value).toBe('Castrol');

    // Typing an unknown name hides "Same as last" instead of mixing unrelated parts.
    await fireEvent.changeText(getByTestId('service-name-input-0'), 'Drain plug gasket');
    expect(queryByTestId('service-fill-last-0')).toBeNull();
  });

  it('displays translated error when server responds with 422 service_log.duplicate_category', async () => {
    const onSubmit = jest.fn().mockRejectedValue(
      new ApiError({
        status: 422,
        code: 'service_log.duplicate_category',
        fields: { 'items.0.name': 'service_log.duplicate_category' },
      }),
    );

    const { getByTestId, getAllByText, getByText } = await render(
      <ServiceLogForm
        vehicle={VEHICLE}
        categories={CATEGORIES}
        defaults={[]}
        apiVersion={39}
        prefs={DEFAULT_PREFS}
        isOffline={false}
        isPending={false}
        onSubmit={onSubmit}
        onSaved={jest.fn()}
      />,
    );

    await fireEvent.press(getByTestId('service-category-select-0'));
    await fireEvent.press(getByText('Oil change'));
    await fireEvent.press(getByTestId('service-log-save-button'));

    await waitFor(() =>
      expect(
        getAllByText('Items of the same category need different names.').length,
      ).toBeGreaterThanOrEqual(1),
    );
  });
});
