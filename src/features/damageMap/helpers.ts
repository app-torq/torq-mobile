import type { components } from '@/api/schema';
import type { BadgeTone } from '@/theme';

export const DAMAGE_MAP_MIN_API_VERSION = 38;

export type DamageMark = components['schemas']['DamageMark'];
export type DamageMarkInput = components['schemas']['DamageMarkInput'];
export type ConditionFindingRef = components['schemas']['ConditionFindingRef'];
export type Attachment = components['schemas']['Attachment'];

export const OUTLINE_VIEWS = ['top', 'left', 'right', 'front', 'rear'] as const;
export type OutlineView = (typeof OUTLINE_VIEWS)[number];

export type OutlineType = 'car' | 'motorcycle' | 'van';

export const MARK_KINDS = ['damage', 'rust', 'leak'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export interface OutlineSize {
  width: number;
  height: number;
}

const CAR_SIZES: Record<OutlineView, OutlineSize> = {
  top: { width: 400, height: 200 },
  left: { width: 400, height: 200 },
  right: { width: 400, height: 200 },
  front: { width: 200, height: 180 },
  rear: { width: 200, height: 180 },
};

const MOTORCYCLE_SIZES: Record<OutlineView, OutlineSize> = {
  top: { width: 400, height: 140 },
  left: { width: 400, height: 240 },
  right: { width: 400, height: 240 },
  front: { width: 140, height: 240 },
  rear: { width: 140, height: 240 },
};

const VAN_SIZES: Record<OutlineView, OutlineSize> = {
  top: { width: 440, height: 200 },
  left: { width: 440, height: 220 },
  right: { width: 440, height: 220 },
  front: { width: 200, height: 230 },
  rear: { width: 200, height: 230 },
};

export function isOutlineView(value: string | null | undefined): value is OutlineView {
  return typeof value === 'string' && (OUTLINE_VIEWS as readonly string[]).includes(value);
}

export function isMarkKind(value: string | null | undefined): value is MarkKind {
  return typeof value === 'string' && (MARK_KINDS as readonly string[]).includes(value);
}

export function resolveOutlineType(vehicleType: string | null | undefined): OutlineType {
  if (vehicleType === 'motorcycle') return 'motorcycle';
  if (vehicleType === 'van') return 'van';
  return 'car';
}

export function outlineViewBox(
  vehicleType: string | null | undefined,
  view: OutlineView,
): OutlineSize {
  switch (resolveOutlineType(vehicleType)) {
    case 'motorcycle':
      return MOTORCYCLE_SIZES[view];
    case 'van':
      return VAN_SIZES[view];
    default:
      return CAR_SIZES[view];
  }
}

export function markKindTone(kind: string): BadgeTone {
  switch (kind) {
    case 'damage':
      return 'danger';
    case 'rust':
      return 'warning';
    case 'leak':
      return 'info';
    default:
      return 'neutral';
  }
}

export function markKindColor(kind: string): string {
  switch (kind) {
    case 'damage':
      return '#ef4444';
    case 'rust':
      return '#f97316';
    case 'leak':
      return '#38bdf8';
    default:
      return '#a1a1aa';
  }
}

export function markKindLabel(kind: string, t: (key: string) => string): string {
  if (isMarkKind(kind)) {
    return t(`damageMap.kinds.${kind}`);
  }
  return kind;
}

export function viewLabel(view: string, t: (key: string) => string): string {
  if (isOutlineView(view)) {
    return t(`damageMap.views.${view}`);
  }
  return view;
}

/** Pick a sensible default mark kind when placing a condition report finding. */
export function defaultKindForArea(area: string | null | undefined): MarkKind {
  switch (area) {
    case 'underbody_rust':
      return 'rust';
    case 'leaks':
      return 'leak';
    default:
      return 'damage';
  }
}

export function clampCoord(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

export function roundCoord(value: number): number {
  return Math.round(clampCoord(value) * 10000) / 10000;
}

export function pointFromTouch(
  locationX: number,
  locationY: number,
  width: number,
  height: number,
): { x: number; y: number } | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  return {
    x: roundCoord(locationX / width),
    y: roundCoord(locationY / height),
  };
}

export function countOpenMarks(marks: readonly DamageMark[]): number {
  let count = 0;
  for (const m of marks) {
    if (!m.fixed) count += 1;
  }
  return count;
}

export function countOpenMarksByView(
  marks: readonly DamageMark[],
): Record<OutlineView, number> {
  const counts: Record<OutlineView, number> = {
    top: 0,
    left: 0,
    right: 0,
    front: 0,
    rear: 0,
  };
  for (const m of marks) {
    if (!m.fixed && isOutlineView(m.view)) {
      counts[m.view] += 1;
    }
  }
  return counts;
}

export function filterDamageMarks(
  marks: readonly DamageMark[],
  options: {
    view: OutlineView;
    kind: MarkKind | 'all';
    showFixed: boolean;
    alwaysIncludeId?: number | null;
  },
): DamageMark[] {
  return marks.filter((m) => {
    if (m.view !== options.view) return false;
    if (options.alwaysIncludeId != null && m.id === options.alwaysIncludeId) return true;
    if (!options.showFixed && m.fixed) return false;
    if (options.kind !== 'all' && m.kind !== options.kind) return false;
    return true;
  });
}
