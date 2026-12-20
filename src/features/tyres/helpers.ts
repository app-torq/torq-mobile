import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import { inputToMetric, type Formatter, type NumberFormat } from '@/lib/format';
import { LENGTH, type DistanceUnit, type LengthUnit } from '@/lib/units';

export type TyreSet = components['schemas']['TyreSet'];
export type TyreSwap = components['schemas']['TyreSwap'];
export type TyreTreadMeasurement = components['schemas']['TyreTreadMeasurement'];
export type TyreSpareWheel = components['schemas']['TyreSpareWheel'];
export type TyreSpareWheelInput = components['schemas']['TyreSpareWheelInput'];
export type ServiceLog = components['schemas']['ServiceLog'];

export const TYRE_SINGLE_AXLE_MIN_API_VERSION = 38;
export const SPARE_WHEEL_MIN_API_VERSION = 38;
export const SPACE_SAVER_HINT_KMH = 80;

export const TYRE_SWAP_AXLES = ['all', 'front', 'rear'] as const;
export type TyreSwapAxle = (typeof TYRE_SWAP_AXLES)[number];

export const SPARE_WHEEL_KINDS = ['full_size', 'space_saver', 'none'] as const;
export type SpareWheelKind = (typeof SPARE_WHEEL_KINDS)[number];

export const SPARE_WHEEL_TYPES = ['steel', 'alloy', 'other'] as const;
export type SpareWheelType = (typeof SPARE_WHEEL_TYPES)[number];

export const SPARE_WHEEL_LOCATIONS = ['trunk', 'underneath', 'tailgate', 'roof', 'other'] as const;
export type SpareWheelLocation = (typeof SPARE_WHEEL_LOCATIONS)[number];

const KNOWN_SEASONS = new Set(['summer', 'winter', 'all_season', 'other']);
const KNOWN_SPARE_KINDS = new Set<string>(SPARE_WHEEL_KINDS);
const KNOWN_SPARE_TYPES = new Set<string>(SPARE_WHEEL_TYPES);
const KNOWN_SPARE_LOCATIONS = new Set<string>(SPARE_WHEEL_LOCATIONS);

export function tyreSeasonLabel(season: string, t: TFunction): string {
  if (KNOWN_SEASONS.has(season)) {
    return t(`tyres.seasons.${season}`);
  }
  return season;
}

/** Translation key of the "Mounted" status, naming the axle when the set is on only one. */
export function mountedStatusKey(axle: string | null | undefined): string {
  if (axle === 'front') return 'tyres.status.mountedFront';
  if (axle === 'rear') return 'tyres.status.mountedRear';
  return 'tyres.status.mounted';
}

/** Display label for a swap's axle; null for both axles so full swaps read as before. */
export function tyreSwapAxleLabel(axle: string | null | undefined, t: TFunction): string | null {
  if (!axle || axle === 'all') return null;
  if (axle === 'front' || axle === 'rear') return t(`tyres.axles.${axle}`);
  return axle;
}

function occupiesAxle(mountedAxle: string | null | undefined, target: 'front' | 'rear'): boolean {
  return !mountedAxle || mountedAxle === 'all' || mountedAxle === target;
}

/**
 * Returns the currently mounted set(s) that the server will automatically unmount
 * when recording a new mount without an explicit unmounted set on or after the latest swap.
 */
export function displacedSetsForSwap(
  sets: readonly Pick<TyreSet, 'id' | 'name' | 'mounted' | 'mounted_axle'>[],
  params: {
    mountedSetId: number | null;
    unmountedSetId: number | null;
    axle: TyreSwapAxle;
    swappedOn: string;
    latestSwapDate?: string | null;
  },
): Pick<TyreSet, 'id' | 'name' | 'mounted' | 'mounted_axle'>[] {
  const { mountedSetId, unmountedSetId, axle, swappedOn, latestSwapDate } = params;
  if (mountedSetId === null || unmountedSetId !== null) return [];
  if (latestSwapDate && swappedOn < latestSwapDate) return [];

  const targetAxles: readonly ('front' | 'rear')[] =
    axle === 'all' ? ['front', 'rear'] : [axle];
  const displaced: Pick<TyreSet, 'id' | 'name' | 'mounted' | 'mounted_axle'>[] = [];
  for (const a of targetAxles) {
    const match = sets.find(
      (s) => s.mounted && s.id !== mountedSetId && occupiesAxle(s.mounted_axle, a),
    );
    if (match && !displaced.some((d) => d.id === match.id)) {
      displaced.push(match);
    }
  }
  return displaced;
}

export function spareWheelKindLabel(kind: string, t: TFunction): string {
  if (KNOWN_SPARE_KINDS.has(kind)) {
    return t(`tyres.spare.kinds.${kind}`);
  }
  return kind;
}

export function spareWheelTypeLabel(wheelType: string, t: TFunction): string {
  if (KNOWN_SPARE_TYPES.has(wheelType)) {
    return t(`tyres.spare.wheelTypes.${wheelType}`);
  }
  return wheelType;
}

export function spareWheelLocationLabel(location: string, t: TFunction): string {
  if (KNOWN_SPARE_LOCATIONS.has(location)) {
    return t(`tyres.spare.locations.${location}`);
  }
  return location;
}

export type TreadTone = 'danger' | 'warning' | 'success' | 'neutral';

/**
 * Classifies minimum tread depth in mm:
 * - < 1.6 mm: critical (legal minimum)
 * - < 4.0 mm for winter tyres or < 3.0 mm otherwise: low
 * - >= threshold: healthy
 */
export function treadTone(minDepthMm: number | null, season?: string): TreadTone {
  if (minDepthMm === null) return 'neutral';
  if (minDepthMm < 1.6) return 'danger';
  const warnThreshold = season === 'winter' ? 4.0 : 3.0;
  if (minDepthMm < warnThreshold) return 'warning';
  return 'success';
}

export function groupTyreSets(sets: readonly TyreSet[]): {
  mounted: TyreSet[];
  stored: TyreSet[];
  retired: TyreSet[];
} {
  const mounted: TyreSet[] = [];
  const stored: TyreSet[] = [];
  const retired: TyreSet[] = [];

  for (const s of sets) {
    if (s.mounted) {
      mounted.push(s);
    } else if (s.retired) {
      retired.push(s);
    } else {
      stored.push(s);
    }
  }
  return { mounted, stored, retired };
}

export function formatTreadPositions(
  m: TyreTreadMeasurement,
  fmt: Formatter,
  t: TFunction,
): string {
  const parts: string[] = [];
  const push = (labelKey: string, val: number | null) => {
    if (val !== null) {
      parts.push(`${t(labelKey)} ${fmt.lengthRange(val, null, 'sag')}`);
    }
  };

  push('tyres.tread.positions.fl', m.front_left_mm);
  push('tyres.tread.positions.fr', m.front_right_mm);
  push('tyres.tread.positions.rl', m.rear_left_mm);
  push('tyres.tread.positions.rr', m.rear_right_mm);
  push('tyres.tread.positions.f', m.front_mm);
  push('tyres.tread.positions.r', m.rear_mm);

  return parts.join(' · ');
}

/**
 * Parses a tread depth input typed in the user's length unit (mm or in)
 * into metric mm (0–50 mm). Returns null for blank, undefined for invalid/out-of-range.
 */
export function parseTreadInputMm(
  raw: string,
  lengthUnit: LengthUnit,
  numberFormat: NumberFormat,
): number | null | undefined {
  const mm = inputToMetric(raw, LENGTH.sag[lengthUnit], numberFormat, false);
  if (mm === null || mm === undefined) return mm;
  const rounded = Math.round(mm * 10) / 10;
  if (rounded < 0 || rounded > 50) return undefined;
  return rounded;
}

export interface TyreSetCostSummary {
  tyresCost: number | null;
  wheelsCost: number | null;
  totalCost: number | null;
  hasCosts: boolean;
}

/**
 * Summarizes tyres and wheels costs for a tyre set, handling both API level 31+
 * (`wheels_cost_cents`, `total_cents`) and older servers where only
 * `purchase_cost_cents` is present.
 */
export function tyreSetCostSummary(
  set: Pick<TyreSet, 'purchase_cost_cents' | 'wheels_cost_cents' | 'total_cents'>,
): TyreSetCostSummary {
  const tyresCost = set.purchase_cost_cents ?? null;
  const wheelsCost = set.wheels_cost_cents ?? null;
  const apiTotal = typeof set.total_cents === 'number' ? set.total_cents : null;

  const hasCosts =
    tyresCost !== null || wheelsCost !== null || (apiTotal !== null && apiTotal > 0);

  let totalCost: number | null = null;
  if (tyresCost !== null && wheelsCost !== null) {
    totalCost = apiTotal ?? tyresCost + wheelsCost;
  } else if (tyresCost === null && wheelsCost === null && apiTotal !== null && apiTotal > 0) {
    totalCost = apiTotal;
  }

  return { tyresCost, wheelsCost, totalCost, hasCosts };
}

/**
 * Builds a concise label for a service entry in the tyre swap picker:
 * date, optional odometer reading, and item category names.
 */
export function formatServiceLogOptionLabel(
  log: Pick<ServiceLog, 'service_date' | 'odometer_km' | 'items'>,
  fmt: Formatter,
  unit: DistanceUnit,
  resolveCategoryName: (categoryId: number) => string,
): string {
  const parts: string[] = [fmt.date(log.service_date)];
  if (log.odometer_km !== null) {
    parts.push(fmt.distance(log.odometer_km, unit));
  }
  const categories = log.items
    .map((item) => resolveCategoryName(item.category_id))
    .filter((name) => name.length > 0);
  if (categories.length > 0) {
    const unique = Array.from(new Set(categories));
    parts.push(unique.join(', '));
  }
  return parts.join(' · ');
}
