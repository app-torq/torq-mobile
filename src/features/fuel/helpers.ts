import type { components } from '@/api/schema';

export const FUEL_MIN_API_VERSION = 35;

export type FillUp = components['schemas']['FillUp'];
export type FillUpInput = components['schemas']['FillUpInput'];
export type FillUpList = components['schemas']['FillUpList'];
export type FillUpSummary = components['schemas']['FillUpSummary'];
export type FuelLoggingInput = components['schemas']['FuelLoggingInput'];
export type FuelLoggingResult = components['schemas']['FuelLoggingResult'];

/** Total in cents for volumeMl at centsPerL per litre, rounded half away from zero. */
export function totalFromPrice(centsPerL: number, volumeMl: number): number {
  const x = Math.round(((centsPerL * volumeMl) / 1000) * 1e6) / 1e6;
  return Math.sign(x) * Math.round(Math.abs(x));
}

/** Price in cents per litre for totalCents paid for volumeMl. */
export function priceFromTotal(totalCents: number, volumeMl: number): number {
  return (totalCents * 1000) / volumeMl;
}

export interface FuelEntryVisibility {
  apiVersion: number;
  canViewFuel: boolean;
  canManageFuelLogging: boolean;
  fuelLogging?: boolean;
  fillUpCount?: number;
}

/**
 * Whether the Fuel entry point should appear on the vehicle overview screen:
 * requires API level 35+ and `fuel.view`, plus at least one of:
 * `fuel_logging` is on, fill-ups already exist, or `fuel_logging.manage` is granted.
 */
export function shouldShowFuelEntry({
  apiVersion,
  canViewFuel,
  canManageFuelLogging,
  fuelLogging,
  fillUpCount = 0,
}: FuelEntryVisibility): boolean {
  if (apiVersion < FUEL_MIN_API_VERSION || !canViewFuel) return false;
  return Boolean(fuelLogging) || fillUpCount > 0 || canManageFuelLogging;
}
