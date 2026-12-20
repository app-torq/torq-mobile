import type { TFunction } from 'i18next';

import { createFormatter, defaultPrefs } from '@/lib/format';

import {
  formatServiceLogOptionLabel,
  formatTreadPositions,
  groupTyreSets,
  parseTreadInputMm,
  treadTone,
  tyreSeasonLabel,
  tyreSetCostSummary,
  type TyreSet,
  type TyreTreadMeasurement,
} from './helpers';

const t = ((key: string) => key) as unknown as TFunction;

function makeSet(overrides: Partial<TyreSet>): TyreSet {
  return {
    id: 1,
    vehicle_id: 1,
    name: 'Summer',
    season: 'summer',
    brand: '',
    model: '',
    size_front: '',
    size_rear: '',
    dot_front: '',
    dot_rear: '',
    wheel_details: '',
    storage_location: '',
    purchase_date: null,
    purchase_cost_cents: null,
    retired: false,
    notes: '',
    mounted: false,
    mounted_axle: null,
    distance_km: 0,
    latest_tread: null,
    tread_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('tyres helpers', () => {
  it('translates known seasons and falls back safely for unknown values', () => {
    expect(tyreSeasonLabel('summer', t)).toBe('tyres.seasons.summer');
    expect(tyreSeasonLabel('winter', t)).toBe('tyres.seasons.winter');
    expect(tyreSeasonLabel('all_season', t)).toBe('tyres.seasons.all_season');
    expect(tyreSeasonLabel('track_slick', t)).toBe('track_slick');
  });

  it('classifies tread depth severity for summer and winter tyres', () => {
    expect(treadTone(null, 'summer')).toBe('neutral');
    expect(treadTone(1.5, 'summer')).toBe('danger');
    expect(treadTone(2.5, 'summer')).toBe('warning');
    expect(treadTone(3.5, 'summer')).toBe('success');
    expect(treadTone(3.5, 'winter')).toBe('warning');
    expect(treadTone(4.2, 'winter')).toBe('success');
  });

  it('groups sets into mounted, stored, and retired', () => {
    const sets = [
      makeSet({ id: 1, mounted: true }),
      makeSet({ id: 2, mounted: false, retired: false }),
      makeSet({ id: 3, mounted: false, retired: true }),
    ];
    const grouped = groupTyreSets(sets);
    expect(grouped.mounted.map((s) => s.id)).toEqual([1]);
    expect(grouped.stored.map((s) => s.id)).toEqual([2]);
    expect(grouped.retired.map((s) => s.id)).toEqual([3]);
  });

  it('parses tread inputs in mm and inches and rejects out-of-range values', () => {
    expect(parseTreadInputMm('', 'mm', 'point')).toBeNull();
    expect(parseTreadInputMm('6.5', 'mm', 'point')).toBe(6.5);
    expect(parseTreadInputMm('6,5', 'mm', 'comma')).toBe(6.5);
    expect(parseTreadInputMm('0.25', 'in', 'point')).toBe(6.4);
    expect(parseTreadInputMm('-1', 'mm', 'point')).toBeUndefined();
    expect(parseTreadInputMm('55', 'mm', 'point')).toBeUndefined();
    expect(parseTreadInputMm('abc', 'mm', 'point')).toBeUndefined();
  });

  it('formats 4-wheel and motorcycle tread positions', () => {
    const fmt = createFormatter(defaultPrefs, (u) => u);
    const carMeasurement: TyreTreadMeasurement = {
      id: 1,
      tyre_set_id: 1,
      measured_on: '2026-10-01',
      odometer_km: 120000,
      hour_meter_id: null,
      hours: null,
      front_left_mm: 6.5,
      front_right_mm: 6.4,
      rear_left_mm: 7.0,
      rear_right_mm: 7.0,
      front_mm: null,
      rear_mm: null,
      min_depth_mm: 6.4,
      notes: '',
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    };
    expect(formatTreadPositions(carMeasurement, fmt, t)).toContain('tyres.tread.positions.fl 6.5 mm');
    expect(formatTreadPositions(carMeasurement, fmt, t)).toContain('tyres.tread.positions.rr 7 mm');
  });

  it('summarizes tyres, wheels, and total costs across API versions', () => {
    expect(
      tyreSetCostSummary({
        purchase_cost_cents: null,
        wheels_cost_cents: null,
        total_cents: 0,
      }),
    ).toEqual({ tyresCost: null, wheelsCost: null, totalCost: null, hasCosts: false });

    expect(
      tyreSetCostSummary({
        purchase_cost_cents: 60000,
        wheels_cost_cents: null,
        total_cents: 60000,
      }),
    ).toEqual({ tyresCost: 60000, wheelsCost: null, totalCost: null, hasCosts: true });

    expect(
      tyreSetCostSummary({
        purchase_cost_cents: 60000,
        wheels_cost_cents: 85000,
        total_cents: 145000,
      }),
    ).toEqual({ tyresCost: 60000, wheelsCost: 85000, totalCost: 145000, hasCosts: true });

    // Legacy server (API < 31) where wheels_cost_cents and total_cents are absent
    expect(
      tyreSetCostSummary({
        purchase_cost_cents: 45000,
        wheels_cost_cents: undefined,
        total_cents: undefined,
      }),
    ).toEqual({ tyresCost: 45000, wheelsCost: null, totalCost: null, hasCosts: true });
  });

  it('formats service log option labels for the swap picker', () => {
    const fmt = createFormatter(defaultPrefs, (u) => u);
    const names: Record<number, string> = { 1: 'Tyres', 2: 'Brake Fluid' };
    const label = formatServiceLogOptionLabel(
      {
        service_date: '2026-10-15',
        odometer_km: 45200,
        items: [
          { category_id: 1 } as never,
          { category_id: 1 } as never,
          { category_id: 2 } as never,
        ],
      },
      fmt,
      'km',
      (id) => names[id] ?? '',
    );
    expect(label).toContain('2026-10-15');
    expect(label).toContain('45,200 km');
    expect(label).toContain('Tyres, Brake Fluid');
  });
});
