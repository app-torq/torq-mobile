import type { components } from '@/api/schema';

export type Accessory = components['schemas']['Accessory'];
export type AccessoryFilter = 'all' | 'fitted' | 'removed';

export function isAccessoryRemoved(accessory: Pick<Accessory, 'removed_on'>): boolean {
  return accessory.removed_on !== null && accessory.removed_on.trim().length > 0;
}

export function filterAccessories<T extends Pick<Accessory, 'removed_on'>>(
  items: readonly T[],
  filter: AccessoryFilter,
): T[] {
  if (filter === 'fitted') {
    return items.filter((item) => !isAccessoryRemoved(item));
  }
  if (filter === 'removed') {
    return items.filter((item) => isAccessoryRemoved(item));
  }
  return [...items];
}

export function countAccessories<T extends Pick<Accessory, 'removed_on'>>(
  items: readonly T[],
): { total: number; fitted: number; removed: number } {
  let fitted = 0;
  let removed = 0;
  for (const item of items) {
    if (isAccessoryRemoved(item)) {
      removed += 1;
    } else {
      fitted += 1;
    }
  }
  return { total: items.length, fitted, removed };
}

export function accessorySubtitleParts(
  accessory: Pick<Accessory, 'manufacturer' | 'model' | 'part_number'>,
  vehicleLabel?: string | null,
): string[] {
  const brandModel = [accessory.manufacturer, accessory.model]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');
  const partNumber = accessory.part_number.trim();

  return [vehicleLabel?.trim() || null, brandModel || null, partNumber || null].filter(
    (part): part is string => Boolean(part),
  );
}
