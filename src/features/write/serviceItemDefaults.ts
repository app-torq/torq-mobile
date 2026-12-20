import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import { categoryName } from '@/features/read/labels';
import {
  inputToMetric,
  metricField,
  readMetricField,
  toInputValue,
  type MetricField,
  type NumberFormat,
} from '@/lib/format';
import { QUANTITY, type QuantityUnit } from '@/lib/units';

export type ServiceAxle = 'front' | 'rear' | 'both';
export const SERVICE_AXLES: readonly ServiceAxle[] = ['front', 'rear', 'both'];

export type ServiceItemParts = components['schemas']['ServiceItemParts'];
export type ServiceItemLast = components['schemas']['ServiceItemLast'];
export type ServiceItemDefaultEntry =
  components['schemas']['ServiceItemDefaults']['items'][number];
export type ServiceCategory = components['schemas']['ServiceCategory'];
export type ServiceItem = components['schemas']['ServiceItem'];

export interface DraftServiceItem {
  key: string;
  /** Existing item ID when editing a service log, so server-side hidden fields stay intact. */
  id?: number;
  categoryId: number | null;
  axle: ServiceAxle | null;
  brand: string;
  specification: string;
  quantityText: string;
  quantityUnit: QuantityUnit;
  /** Preserves the exact metric quantity_ml when pre-filled and left unedited. */
  quantityInitial: MetricField | null;
  oemPartNumber: string;
  aftermarketPartNumber: string;
  costText: string;
  /** Preserves existing cost_type when editing; defaults from category.is_fluid for new items. */
  costType?: string;
}

export function createDraftServiceItem(defaultUnit: QuantityUnit): DraftServiceItem {
  return {
    key: `${Date.now()}-${Math.random()}`,
    categoryId: null,
    axle: null,
    brand: '',
    specification: '',
    quantityText: '',
    quantityUnit: defaultUnit,
    quantityInitial: null,
    oemPartNumber: '',
    aftermarketPartNumber: '',
    costText: '',
  };
}

export function draftServiceItemFromExisting(
  item: ServiceItem,
  availableUnits: readonly QuantityUnit[],
  numberFormat: NumberFormat,
): DraftServiceItem {
  const unit = resolveDefaultQuantityUnit(
    item.quantity_unit,
    availableUnits,
    availableUnits[0] ?? 'L',
  );
  const quantityInitial =
    item.quantity_ml !== null ? metricField(item.quantity_ml, QUANTITY[unit], numberFormat) : null;

  return {
    key: `existing-${item.id}`,
    id: item.id,
    categoryId: item.category_id,
    axle: isServiceAxle(item.axle) ? item.axle : null,
    brand: item.brand,
    specification: item.specification,
    quantityText: quantityInitial ? quantityInitial.text : '',
    quantityUnit: unit,
    quantityInitial,
    oemPartNumber: item.oem_part_number,
    aftermarketPartNumber: item.aftermarket_part_number,
    costText:
      item.cost_cents !== null ? toInputValue(item.cost_cents / 100, numberFormat, 2) : '',
    costType: item.cost_type,
  };
}

export function isServiceAxle(value: string | null | undefined): value is ServiceAxle {
  return value === 'front' || value === 'rear' || value === 'both';
}

export function axleLabel(axle: string | null | undefined, t: TFunction): string | null {
  if (!axle) return null;
  if (isServiceAxle(axle)) {
    return t(`logbook.axle.${axle}`);
  }
  // Forward-compatible fallback for unknown future axle values.
  return axle;
}

/**
 * Resolves the "Same as last" default for a service item.
 * On servers at API level 38+, uses per-axle `last_by_axle` when an axle
 * (`front`, `rear`, `both`) is selected; falls back to `last` when no axle is
 * selected or on older servers (`api_version < 38`).
 */
export function resolveLastServiceItemDefault(
  defaults: ServiceItemDefaultEntry | undefined,
  axle: ServiceAxle | null,
  apiVersion: number,
): ServiceItemLast | null {
  if (!defaults) return null;
  if (apiVersion >= 38 && axle !== null && defaults.last_by_axle) {
    return defaults.last_by_axle[axle] ?? null;
  }
  return defaults.last ?? null;
}

/**
 * Builds picker options for a service item's category selector.
 * Excludes archived categories for new items, while preserving an existing
 * item's currently selected archived category (e.g. `brake_pads_rotors`) so
 * historical entries stay editable.
 */
export function categoryOptionsForItem(
  categories: readonly ServiceCategory[],
  currentCategoryId: number | null,
  vehicleType: string | null | undefined,
  t: TFunction,
): { value: number; label: string }[] {
  return categories
    .filter(
      (cat) =>
        cat.id === currentCategoryId ||
        (!cat.archived && (!cat.vehicle_type || !vehicleType || cat.vehicle_type === vehicleType)),
    )
    .map((cat) => ({
      value: cat.id,
      label: categoryName(cat.id, categories, t),
    }));
}

function resolveDefaultQuantityUnit(
  sourceUnit: string | null | undefined,
  availableUnits: readonly QuantityUnit[],
  fallbackUnit: QuantityUnit,
): QuantityUnit {
  if (sourceUnit && (availableUnits as readonly string[]).includes(sourceUnit)) {
    return sourceUnit as QuantityUnit;
  }
  return availableUnits[0] ?? fallbackUnit;
}

/**
 * Applies parts defaults (from the vehicle's service plan or last service entry)
 * to a draft item without touching cost or category.
 */
export function applyServiceItemDefaults(
  item: DraftServiceItem,
  source: ServiceItemParts,
  availableUnits: readonly QuantityUnit[],
  numberFormat: NumberFormat,
): DraftServiceItem {
  const unit = resolveDefaultQuantityUnit(source.quantity_unit, availableUnits, item.quantityUnit);
  const quantityInitial =
    source.quantity_ml !== null ? metricField(source.quantity_ml, QUANTITY[unit], numberFormat) : null;

  return {
    ...item,
    brand: source.brand,
    specification: source.specification,
    quantityUnit: unit,
    quantityText: quantityInitial ? quantityInitial.text : '',
    quantityInitial,
    oemPartNumber: source.oem_part_number,
    aftermarketPartNumber: source.aftermarket_part_number,
  };
}

/**
 * Reads the draft item's metric quantity in mL. When pre-filled and untouched,
 * returns the exact stored metric value so rounding to display units never drifts.
 */
export function readDraftQuantityMl(
  item: DraftServiceItem,
  numberFormat: NumberFormat,
): number | null | undefined {
  if (item.quantityInitial) {
    return readMetricField(
      item.quantityText,
      item.quantityInitial,
      QUANTITY[item.quantityUnit],
      numberFormat,
      true,
    );
  }
  return inputToMetric(item.quantityText, QUANTITY[item.quantityUnit], numberFormat, true);
}
