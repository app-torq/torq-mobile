import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import type { Formatter } from '@/lib/format';
import type { DistanceUnit, QuantityUnit } from '@/lib/units';

export type ServicePlanItem = components['schemas']['ServicePlanItem'];
export type ServicePlanLastDone = components['schemas']['ServicePlanLastDone'];
export type ServicePlanNextDue = components['schemas']['ServicePlanNextDue'];
export type ServiceItemParts = components['schemas']['ServiceItemParts'];

const QUANTITY_UNITS = new Set<QuantityUnit>(['L', 'mL', 'qt', 'gal', 'fl_oz']);

function toQuantityUnit(raw: string | null | undefined): QuantityUnit {
  if (raw && QUANTITY_UNITS.has(raw as QuantityUnit)) {
    return raw as QuantityUnit;
  }
  return 'L';
}

/**
 * Formats a service plan item's interval, e.g.
 * "Every 10,000 km or 12 months".
 */
export function formatPlanInterval(
  item: Pick<ServicePlanItem, 'interval_km' | 'interval_hours' | 'interval_months'>,
  fmt: Formatter,
  unit: DistanceUnit,
  t: TFunction,
): string {
  const parts: string[] = [];
  if (item.interval_km !== null) {
    parts.push(fmt.distance(item.interval_km, unit));
  }
  if (item.interval_hours !== null) {
    parts.push(fmt.hours(item.interval_hours));
  }
  if (item.interval_months !== null) {
    parts.push(t('reminders.plan.intervalMonths', { count: item.interval_months }));
  }
  if (parts.length === 0) return '';
  return t('reminders.plan.interval', {
    value: parts.join(` ${t('reminders.plan.or')} `),
  });
}

/**
 * Formats when a plan item was last done, e.g.
 * "Last done 2026-03-12 at 48,200 km" or "Never done".
 */
export function formatPlanLastDone(
  lastDone: Pick<ServicePlanLastDone, 'date' | 'odometer_km' | 'hours'> | null | undefined,
  fmt: Formatter,
  unit: DistanceUnit,
  t: TFunction,
): string {
  if (!lastDone) {
    return t('reminders.plan.neverDone');
  }
  const readings: string[] = [];
  if (lastDone.odometer_km !== null) {
    readings.push(fmt.distance(lastDone.odometer_km, unit));
  }
  if (lastDone.hours !== null) {
    readings.push(fmt.hours(lastDone.hours));
  }
  const date = fmt.date(lastDone.date);
  if (readings.length === 0) {
    return t('reminders.plan.lastDone', { date });
  }
  return t('reminders.plan.lastDoneAt', { date, reading: readings.join(' · ') });
}

/**
 * Formats what's left (or overdue) for a plan item's `next_due`.
 */
export function formatPlanRemaining(
  nextDue: Pick<ServicePlanNextDue, 'remaining_km' | 'remaining_hours' | 'remaining_days'>,
  fmt: Formatter,
  unit: DistanceUnit,
  t: TFunction,
): string {
  const parts: string[] = [];
  if (nextDue.remaining_km !== null) {
    parts.push(
      nextDue.remaining_km >= 0
        ? t('reminders.plan.remainingKm', { value: fmt.distance(nextDue.remaining_km, unit) })
        : t('reminders.plan.overKm', { value: fmt.distance(-nextDue.remaining_km, unit) }),
    );
  }
  if (nextDue.remaining_hours !== null) {
    parts.push(
      nextDue.remaining_hours >= 0
        ? t('reminders.plan.remainingHours', { value: fmt.hours(nextDue.remaining_hours) })
        : t('reminders.plan.overHours', { value: fmt.hours(-nextDue.remaining_hours) }),
    );
  }
  if (nextDue.remaining_days !== null) {
    if (nextDue.remaining_days === 0) {
      parts.push(t('reminders.plan.dueToday'));
    } else if (nextDue.remaining_days > 0) {
      parts.push(t('reminders.plan.remainingDays', { count: nextDue.remaining_days }));
    } else {
      parts.push(t('reminders.plan.overDays', { count: -nextDue.remaining_days }));
    }
  }
  return parts.join(' · ');
}

/**
 * Formats planned parts for a service plan item into a single summary line.
 */
export function formatPlanParts(
  parts: ServiceItemParts | null | undefined,
  fmt: Formatter,
): string {
  if (!parts) return '';
  const pieces: string[] = [];
  if (parts.brand) pieces.push(parts.brand);
  if (parts.specification) pieces.push(parts.specification);
  if (parts.quantity_ml !== null) {
    pieces.push(fmt.quantity(parts.quantity_ml, toQuantityUnit(parts.quantity_unit)));
  }
  if (parts.oem_part_number) pieces.push(parts.oem_part_number);
  if (parts.aftermarket_part_number) pieces.push(parts.aftermarket_part_number);
  return pieces.join(' · ');
}
