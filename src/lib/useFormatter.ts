import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { components } from '@/api/schema';
import { useAuth } from '@/auth';

import {
  createFormatter,
  defaultPrefs,
  type DateFormat,
  type FormatPrefs,
  type Formatter,
  type NumberFormat,
  type TimeFormat,
} from './format';
import {
  FUEL_ECONOMY_UNITS,
  type DisplacementUnit,
  type DistanceUnit,
  type LengthUnit,
  type PowerUnit,
  type PressureUnit,
  type QuantityUnit,
  type TorqueUnit,
  type UnitKey,
  type VolumeUnit,
} from './units';

type User = components['schemas']['User'];
type Vehicle = components['schemas']['Vehicle'];

const DATE_FORMATS: readonly DateFormat[] = ['YYYY-MM-DD', 'DD.MM.YYYY', 'MM/DD/YYYY'];
const NUMBER_FORMATS: readonly NumberFormat[] = ['point', 'comma'];
const TIME_FORMATS: readonly TimeFormat[] = ['24h', '12h'];
const DISTANCE_UNITS: readonly DistanceUnit[] = ['km', 'mi'];
const VOLUME_UNITS: readonly VolumeUnit[] = ['l', 'qt'];
const TORQUE_UNITS: readonly TorqueUnit[] = ['nm', 'lbft'];
const PRESSURE_UNITS: readonly PressureUnit[] = ['bar', 'psi', 'kpa'];
const DISPLACEMENT_UNITS: readonly DisplacementUnit[] = ['cc', 'l', 'ci'];
const POWER_UNITS: readonly PowerUnit[] = ['kw', 'ps', 'hp'];
const LENGTH_UNITS: readonly LengthUnit[] = ['mm', 'in'];
const QUANTITY_UNITS_LIST: readonly QuantityUnit[] = ['L', 'mL', 'qt', 'gal', 'fl_oz'];

function oneOf<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function safeQuantityUnit(value: string | null | undefined): QuantityUnit {
  return oneOf(value, QUANTITY_UNITS_LIST, 'L');
}

export function prefsFromUser(user: User | null): FormatPrefs {
  if (!user) return defaultPrefs;
  return {
    dateFormat: oneOf(user.date_format, DATE_FORMATS, defaultPrefs.dateFormat),
    timeFormat: oneOf(user.time_format, TIME_FORMATS, '24h'),
    numberFormat: oneOf(user.number_format, NUMBER_FORMATS, defaultPrefs.numberFormat),
    currencyCode: user.currency_code || defaultPrefs.currencyCode,
    currencySymbol: user.currency_symbol ?? null,
    distanceUnit: oneOf(user.distance_unit, DISTANCE_UNITS, 'km'),
    volumeUnit: oneOf(user.volume_unit, VOLUME_UNITS, 'l'),
    torqueUnit: oneOf(user.torque_unit, TORQUE_UNITS, 'nm'),
    pressureUnit: oneOf(user.pressure_unit, PRESSURE_UNITS, 'bar'),
    displacementUnit: oneOf(user.displacement_unit, DISPLACEMENT_UNITS, 'cc'),
    powerUnit: oneOf(user.power_unit, POWER_UNITS, 'kw'),
    lengthUnit: oneOf(user.length_unit, LENGTH_UNITS, 'mm'),
    fuelEconomyUnit: oneOf(user.fuel_economy_unit, FUEL_ECONOMY_UNITS, 'l_per_100km'),
  };
}

export function vehicleDistanceUnit(vehicle?: Pick<Vehicle, 'odometer_unit'> | null): DistanceUnit {
  return vehicle?.odometer_unit === 'mi' ? 'mi' : 'km';
}

export function vehicleTitle(vehicle: Pick<Vehicle, 'make' | 'model' | 'model_year'>): string {
  const parts = [
    vehicle.model_year ? String(vehicle.model_year) : null,
    vehicle.make,
    vehicle.model,
  ].filter(Boolean);
  return parts.join(' ');
}

export function useFormatter(): Formatter {
  const { user } = useAuth();
  const { t } = useTranslation();

  return useMemo(() => {
    const prefs = prefsFromUser(user);
    return createFormatter(prefs, (key: UnitKey) => t(`units.${key}`));
  }, [user, t]);
}
