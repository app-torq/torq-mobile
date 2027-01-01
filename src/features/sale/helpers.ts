import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import {
  type Formatter,
  type MetricField,
  metricField,
  type NumberFormat,
  readDistance,
  readMetricField,
} from '@/lib/format';
import type { DistanceUnit, UnitSpec } from '@/lib/units';

export type VehicleSale = components['schemas']['VehicleSale'];

export const VEHICLE_SALE_MIN_API_VERSION = 40;

const CENTS_UNIT_SPEC: UnitSpec = {
  factor: 100,
  decimals: 2,
  // Label is unused by metricField/readMetricField; currency symbol comes from user prefs.
  label: 'km',
};

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function priceField(
  priceCents: number | null | undefined,
  numberFormat: NumberFormat,
): MetricField {
  return metricField(priceCents, CENTS_UNIT_SPEC, numberFormat);
}

export function readPriceCents(
  raw: string,
  initial: MetricField,
  numberFormat: NumberFormat,
): number | null | undefined {
  return readMetricField(raw, initial, CENTS_UNIT_SPEC, numberFormat, true);
}

export interface FormatSaleSummaryOptions {
  unit: DistanceUnit;
  canViewCosts: boolean;
  fmt: Pick<Formatter, 'date' | 'distance' | 'money'>;
  t: TFunction;
}

/**
 * Formats a vehicle sale summary sentence (e.g. "Sold on 2026-12-18 at 142,300 km for €6,500.00"),
 * omitting odometer or price when absent or when `costs.view` is not granted.
 */
export function formatSaleSummary(
  sale: VehicleSale,
  opts: FormatSaleSummaryOptions,
): string {
  const hasOdometer = sale.odometer_km !== null;
  const hasPrice = opts.canViewCosts && sale.price_cents !== null;
  const key = `vehicles.sale.summary${hasOdometer ? 'Odometer' : ''}${hasPrice ? 'Price' : ''}`;

  return opts.t(key, {
    date: opts.fmt.date(sale.sold_on),
    odometer: hasOdometer ? opts.fmt.distance(sale.odometer_km!, opts.unit) : '',
    price: hasPrice ? opts.fmt.money(sale.price_cents!) : '',
  });
}

export interface SaleSubmitPayload {
  sold_on: string;
  odometer_km: number | null;
  price_cents?: number | null;
  confirm_large_jump?: boolean;
}

export interface ValidateSaleInput {
  soldOn: string;
  today: string;
  hasOdometer: boolean;
  odometerText: string;
  initialOdometer: MetricField;
  initialSaleOdometerKm: number | null;
  unit: DistanceUnit;
  canViewCosts: boolean;
  priceText: string;
  initialPrice: MetricField;
  numberFormat: NumberFormat;
}

export interface ValidateSaleResult {
  errors: Record<string, string>;
  payload: SaleSubmitPayload | null;
}

/**
 * Validates sale form inputs and returns error codes (matching the `errors`
 * i18n namespace) or a normalized API payload.
 */
export function validateSaleInput(input: ValidateSaleInput): ValidateSaleResult {
  const errors: Record<string, string> = {};
  const trimmedDate = input.soldOn.trim();

  if (trimmedDate === '') {
    errors.sold_on = 'validation.required';
  } else if (!isValidIsoDate(trimmedDate)) {
    errors.sold_on = 'validation.date';
  } else if (trimmedDate > input.today) {
    errors.sold_on = 'validation.future_date';
  }

  let odometerKm: number | null = input.initialSaleOdometerKm;
  if (input.hasOdometer) {
    if (input.odometerText.trim() === '') {
      errors.odometer_km = 'validation.required';
    } else {
      const parsed = readDistance(
        input.odometerText,
        input.initialOdometer,
        input.unit,
        input.numberFormat,
      );
      if (parsed === null) {
        errors.odometer_km = 'validation.number';
      } else if (parsed < 0) {
        errors.odometer_km = 'validation.non_negative';
      } else {
        odometerKm = parsed;
      }
    }
  }

  let priceCents: number | null = null;
  if (input.canViewCosts) {
    const parsedPrice = readPriceCents(
      input.priceText,
      input.initialPrice,
      input.numberFormat,
    );
    if (parsedPrice === undefined) {
      errors.price_cents = 'validation.number';
    } else if (parsedPrice !== null && parsedPrice < 0) {
      errors.price_cents = 'validation.non_negative';
    } else {
      priceCents = parsedPrice;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors, payload: null };
  }

  return {
    errors: {},
    payload: {
      sold_on: trimmedDate,
      odometer_km: odometerKm,
      ...(input.canViewCosts ? { price_cents: priceCents } : {}),
    },
  };
}
