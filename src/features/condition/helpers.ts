import type { components } from '@/api/schema';
import type { LengthKind } from '@/lib/units';
import type { BadgeTone } from '@/theme';

export const CONDITION_REPORTS_MIN_API_VERSION = 37;

export type ConditionReportSummary = components['schemas']['ConditionReportSummary'];
export type ConditionReport = components['schemas']['ConditionReport'];
export type ConditionReportInput = components['schemas']['ConditionReportInput'];
export type ConditionArea = components['schemas']['ConditionArea'];
export type ConditionFinding = components['schemas']['ConditionFinding'];
export type ConditionFindingInput = components['schemas']['ConditionFindingInput'];
export type ConditionMeasurements = components['schemas']['ConditionMeasurements'];
export type ConditionMeasurementsInput = components['schemas']['ConditionMeasurementsInput'];
export type Attachment = components['schemas']['Attachment'];
export type RepairOrigin = components['schemas']['RepairOrigin'];

export const CONDITION_AREAS = [
  'body_paint',
  'interior',
  'underbody_rust',
  'leaks',
  'tyres',
  'brakes',
] as const;

export type ConditionAreaCode = (typeof CONDITION_AREAS)[number];

export const CONDITION_RATINGS = ['good', 'fair', 'poor', 'not_checked'] as const;

export type ConditionRating = (typeof CONDITION_RATINGS)[number];

export const ATTACHMENT_PHASES = ['before', 'after'] as const;

export type AttachmentPhase = (typeof ATTACHMENT_PHASES)[number];

export type MeasurementKey = keyof ConditionMeasurements;
export type MeasurementGroup = 'tread' | 'pad' | 'disc';
export type MeasurementPosition =
  | 'frontLeft'
  | 'frontRight'
  | 'rearLeft'
  | 'rearRight'
  | 'front'
  | 'rear';

export interface MeasurementDef {
  key: MeasurementKey;
  group: MeasurementGroup;
  position: MeasurementPosition;
}

export const MEASUREMENT_DEFS: readonly MeasurementDef[] = [
  { key: 'tread_front_left_mm', group: 'tread', position: 'frontLeft' },
  { key: 'tread_front_right_mm', group: 'tread', position: 'frontRight' },
  { key: 'tread_rear_left_mm', group: 'tread', position: 'rearLeft' },
  { key: 'tread_rear_right_mm', group: 'tread', position: 'rearRight' },
  { key: 'tread_front_mm', group: 'tread', position: 'front' },
  { key: 'tread_rear_mm', group: 'tread', position: 'rear' },
  { key: 'pad_front_mm', group: 'pad', position: 'front' },
  { key: 'pad_rear_mm', group: 'pad', position: 'rear' },
  { key: 'disc_front_mm', group: 'disc', position: 'front' },
  { key: 'disc_rear_mm', group: 'disc', position: 'rear' },
];

export const GROUP_KIND: Record<MeasurementGroup, LengthKind> = {
  tread: 'tread',
  pad: 'wear',
  disc: 'wear',
};

export const GROUP_MAX_MM: Record<MeasurementGroup, number> = {
  tread: 50,
  pad: 50,
  disc: 100,
};

export function isConditionArea(value: string): value is ConditionAreaCode {
  return (CONDITION_AREAS as readonly string[]).includes(value);
}

export function isConditionRating(value: string): value is ConditionRating {
  return (CONDITION_RATINGS as readonly string[]).includes(value);
}

export function normalizeRating(value: string): ConditionRating {
  return isConditionRating(value) ? value : 'not_checked';
}

export function ratingTone(rating: string): BadgeTone {
  switch (rating) {
    case 'good':
      return 'success';
    case 'fair':
      return 'warning';
    case 'poor':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function defOf(key: MeasurementKey): MeasurementDef {
  const def = MEASUREMENT_DEFS.find((m) => m.key === key);
  if (!def) throw new Error(`Unknown measurement key: ${key}`);
  return def;
}

export function treadKeysFor(vehicleType: string | null | undefined): MeasurementKey[] {
  return vehicleType === 'motorcycle'
    ? ['tread_front_mm', 'tread_rear_mm']
    : [
        'tread_front_left_mm',
        'tread_front_right_mm',
        'tread_rear_left_mm',
        'tread_rear_right_mm',
      ];
}

export function formKeysFor(vehicleType: string | null | undefined): MeasurementKey[] {
  return [
    ...treadKeysFor(vehicleType),
    'pad_front_mm',
    'pad_rear_mm',
    'disc_front_mm',
    'disc_rear_mm',
  ];
}

export function presentIn(
  measurements: ConditionMeasurements | null | undefined,
  group: MeasurementGroup,
): MeasurementDef[] {
  if (!measurements) return [];
  return MEASUREMENT_DEFS.filter((d) => d.group === group && measurements[d.key] != null);
}

export function isMeasurementInRange(mm: number, group: MeasurementGroup): boolean {
  return Number.isFinite(mm) && mm >= 0 && mm <= GROUP_MAX_MM[group];
}

export function attachmentPhaseOf(att: Pick<Attachment, 'phase'>): AttachmentPhase {
  return att.phase === 'after' ? 'after' : 'before';
}

export function splitFindingAttachments(attachments: readonly Attachment[]): {
  before: Attachment[];
  after: Attachment[];
} {
  const before: Attachment[] = [];
  const after: Attachment[] = [];
  for (const att of attachments) {
    if (attachmentPhaseOf(att) === 'after') {
      after.push(att);
    } else {
      before.push(att);
    }
  }
  return { before, after };
}

export function areaLabel(
  area: string,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  if (isConditionArea(area)) {
    return t(`condition.areas.${area}`);
  }
  return area;
}

export function ratingLabel(
  rating: string,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  if (isConditionRating(rating)) {
    return t(`condition.ratings.${rating}`);
  }
  return rating;
}
