import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import type { BadgeTone } from '@/theme';

type ServiceCategory = components['schemas']['ServiceCategory'];

const KNOWN_REPAIR_STATUSES = new Set([
  'planned',
  'in_progress',
  'waiting_on_parts',
  'completed',
]);

const KNOWN_PART_STATUSES = new Set(['needed', 'ordered', 'in_stock', 'installed']);
const KNOWN_REMINDER_STATES = new Set(['upcoming', 'due_soon', 'overdue']);
const KNOWN_FUEL_TYPES = new Set([
  'petrol',
  'diesel',
  'hybrid',
  'electric',
  'lpg',
  'cng',
  'other',
]);

export function repairStatusLabel(status: string, t: TFunction): string {
  const key = KNOWN_REPAIR_STATUSES.has(status) ? status : 'other';
  return t(`repairs.status.${key}`);
}

export function repairStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'in_progress':
      return 'info';
    case 'waiting_on_parts':
      return 'warning';
    case 'completed':
      return 'success';
    default:
      return 'neutral';
  }
}

export function partStatusLabel(status: string, t: TFunction): string {
  const key = KNOWN_PART_STATUSES.has(status) ? status : 'other';
  return t(`repairs.partStatus.${key}`);
}

export function partStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'installed':
      return 'success';
    case 'in_stock':
      return 'info';
    case 'ordered':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function reminderStateLabel(state: string, paused: boolean, t: TFunction): string {
  if (paused) return t('reminders.state.paused');
  const key = KNOWN_REMINDER_STATES.has(state) ? state : 'other';
  return t(`reminders.state.${key}`);
}

export function reminderStateTone(state: string, paused: boolean): BadgeTone {
  if (paused) return 'neutral';
  if (state === 'overdue') return 'danger';
  if (state === 'due_soon') return 'warning';
  return 'success';
}

export function fuelTypeLabel(fuelType: string | null | undefined, t: TFunction): string {
  if (!fuelType) return '—';
  const key = KNOWN_FUEL_TYPES.has(fuelType) ? fuelType : 'other';
  return t(`vehicles.fuel.${key}`);
}

export function categoryName(
  categoryId: number,
  categories: readonly ServiceCategory[] | undefined,
  t: TFunction,
): string {
  const cat = categories?.find((c) => c.id === categoryId);
  if (!cat) return `#${categoryId}`;
  if (cat.custom_name) return cat.custom_name;
  if (cat.builtin_key) {
    const key = `categories.${cat.builtin_key}`;
    const translated = t(key, { defaultValue: '' });
    if (translated) return translated;
    return cat.builtin_key.replace(/_/g, ' ');
  }
  return `#${categoryId}`;
}

/** Formats a service item's label: its category, followed by its name when set. */
export function itemLabel(category: string, name: string | null | undefined): string {
  const trimmed = name?.trim() ?? '';
  return trimmed === '' ? category : `${category} – ${trimmed}`;
}

/**
 * Deduplicates service log items per `(category_id, axle)` pair while
 * preserving order, formatting each entry as `Category` or `Category (Axle)`.
 */
export function serviceLogCategoryLabels(
  items: readonly { category_id: number; axle?: string | null }[],
  categories: readonly ServiceCategory[] | undefined,
  t: TFunction,
  formatAxle: (axle: string | null | undefined, t: TFunction) => string | null,
): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of items) {
    const axleKey = item.axle ?? '';
    const dedupeKey = `${item.category_id}:${axleKey}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const cat = categoryName(item.category_id, categories, t);
    const axleText = formatAxle(item.axle, t);
    labels.push(axleText ? `${cat} (${axleText})` : cat);
  }
  return labels;
}
