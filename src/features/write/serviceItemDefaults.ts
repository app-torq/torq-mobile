import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import {
  inputToMetric,
  metricField,
  readMetricField,
  type MetricField,
  type NumberFormat,
} from '@/lib/format';
import { QUANTITY, type QuantityUnit } from '@/lib/units';

export type ServiceAxle = 'front' | 'rear' | 'both';
export const SERVICE_AXLES: readonly ServiceAxle[] = ['front', 'rear', 'both'];

export type ServiceItemParts = components['schemas']['ServiceItemParts'];

export interface DraftServiceItem {
  key: string;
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
