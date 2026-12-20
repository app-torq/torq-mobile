import type { TFunction } from 'i18next';

import { createFormatter, defaultPrefs } from '@/lib/format';

import {
  displacedSetsForSwap,
  formatServiceLogOptionLabel,
  formatTreadPositions,
  groupTyreSets,
  mountedStatusKey,
  parseTreadInputMm,
  spareWheelKindLabel,
  spareWheelLocationLabel,
  spareWheelTypeLabel,
  treadTone,
  tyreSeasonLabel,
  tyreSetCostSummary,
  tyreSwapAxleLabel,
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

  it('resolves mounted status keys and swap axle labels', () => {
    expect(mountedStatusKey('front')).toBe('tyres.status.mountedFront');
    expect(mountedStatusKey('rear')).toBe('tyres.status.mountedRear');
    expect(mountedStatusKey('all')).toBe('tyres.status.mounted');
    expect(mountedStatusKey(null)).toBe('tyres.status.mounted');

    expect(tyreSwapAxleLabel('front', t)).toBe('tyres.axles.front');
    expect(tyreSwapAxleLabel('rear', t)).toBe('tyres.axles.rear');
    expect(tyreSwapAxleLabel('all', t)).toBeNull();
    expect(tyreSwapAxleLabel(null, t)).toBeNull();
    expect(tyreSwapAxleLabel('middle', t)).toBe('middle');
  });

  it('computes displaced mounted sets for automatic unmounting hints', () => {
    const frontSet = makeSet({ id: 1, name: 'Front Summer', mounted: true, mounted_axle: 'front' });
    const rearSet = makeSet({ id: 2, name: 'Rear Winter', mounted: true, mounted_axle: 'rear' });
    const storedSet = makeSet({ id: 3, name: 'All-Season', mounted: false, mounted_axle: null });
    const sets = [frontSet, rearSet, storedSet];

    // Mounting on all axles displaces both front and rear sets (front first)
    expect(
      displacedSetsForSwap(sets, {
        mountedSetId: 3,
        unmountedSetId: null,
        axle: 'all',
        swappedOn: '2026-10-20',
        latestSwapDate: '2026-10-01',
      }).map((s) => s.id),
    ).toEqual([1, 2]);

    // Single-axle mount displaces only the matching axle
    expect(
      displacedSetsForSwap(sets, {
        mountedSetId: 3,
        unmountedSetId: null,
        axle: 'rear',
        swappedOn: '2026-10-20',
        latestSwapDate: '2026-10-01',
      }).map((s) => s.id),
    ).toEqual([2]);

    // Explicit unmounted set or backdated swap suppresses auto-unmount hint
    expect(
      displacedSetsForSwap(sets, {
        mountedSetId: 3,
        unmountedSetId: 1,
        axle: 'front',
        swappedOn: '2026-10-20',
        latestSwapDate: '2026-10-01',
      }),
    ).toEqual([]);
    expect(
      displacedSetsForSwap(sets, {
        mountedSetId: 3,
        unmountedSetId: null,
        axle: 'all',
        swappedOn: '2026-09-15',
        latestSwapDate: '2026-10-01',
      }),
    ).toEqual([]);

    // Pre-API-38 server where mounted_axle is null still treats mounted set as occupying both axles
    const legacyMounted = makeSet({ id: 10, name: 'Legacy', mounted: true, mounted_axle: null });
    expect(
      displacedSetsForSwap([legacyMounted, storedSet], {
        mountedSetId: 3,
        unmountedSetId: null,
        axle: 'all',
        swappedOn: '2026-10-20',
      }).map((s) => s.id),
    ).toEqual([10]);
  });

  it('translates spare wheel enums and falls back safely for unknown values', () => {
    expect(spareWheelKindLabel('full_size', t)).toBe('tyres.spare.kinds.full_size');
    expect(spareWheelKindLabel('space_saver', t)).toBe('tyres.spare.kinds.space_saver');
    expect(spareWheelKindLabel('none', t)).toBe('tyres.spare.kinds.none');
    expect(spareWheelKindLabel('custom_kind', t)).toBe('custom_kind');

    expect(spareWheelTypeLabel('steel', t)).toBe('tyres.spare.wheelTypes.steel');
    expect(spareWheelTypeLabel('carbon', t)).toBe('carbon');

    expect(spareWheelLocationLabel('trunk', t)).toBe('tyres.spare.locations.trunk');
    expect(spareWheelLocationLabel('frunk', t)).toBe('frunk');
  });

  it('formats speed in km/h and mph', () => {
    const fmt = createFormatter(defaultPrefs, (u) => u);
    expect(fmt.speed(80, 'km')).toBe('80 kmh');
    expect(fmt.speed(80, 'mi')).toBe('50 mph');
  });
});
