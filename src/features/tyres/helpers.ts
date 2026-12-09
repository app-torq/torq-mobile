import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import { inputToMetric, type Formatter, type NumberFormat } from '@/lib/format';
import { LENGTH, type DistanceUnit, type LengthUnit } from '@/lib/units';

export type TyreSet = components['schemas']['TyreSet'];
export type TyreSwap = components['schemas']['TyreSwap'];
export type TyreTreadMeasurement = components['schemas']['TyreTreadMeasurement'];
export type ServiceLog = components['schemas']['ServiceLog'];

const KNOWN_SEASONS = new Set(['summer', 'winter', 'all_season', 'other']);

export function tyreSeasonLabel(season: string, t: TFunction): string {
  if (KNOWN_SEASONS.has(season)) {
    return t(`tyres.seasons.${season}`);
  }
  return season;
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
