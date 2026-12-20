import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import type { BadgeTone } from '@/theme';

export const INSPECTIONS_MIN_API_VERSION = 37;

export type InspectionType = components['schemas']['InspectionType'];
export type InspectionTypeInput = components['schemas']['InspectionTypeInput'];
export type Inspection = components['schemas']['Inspection'];
export type InspectionDefect = components['schemas']['InspectionDefect'];
export type InspectionInput = components['schemas']['InspectionInput'];
export type InspectionTrackingInput = components['schemas']['InspectionTrackingInput'];
export type Reminder = components['schemas']['Reminder'];

export const INSPECTION_RESULTS = ['passed', 'passed_with_defects', 'failed'] as const;
export type InspectionResult = (typeof INSPECTION_RESULTS)[number];

export const MAX_INSPECTION_DEFECTS = 50;
export const DEFAULT_INSPECTION_LEAD_DAYS = 30;

export interface InspectionsEntryVisibility {
  apiVersion: number;
  canViewInspections: boolean;
  canManageInspectionTracking: boolean;
  inspectionTracking?: boolean;
  inspectionCount?: number;
}

/**
 * Whether the Inspections entry point should appear on the vehicle overview screen:
 * requires API level 37+ and `inspections.view`, plus at least one of:
 * `inspection_tracking` is on, inspections already exist, or `inspection_tracking.manage` is granted.
 */
export function shouldShowInspectionsEntry({
  apiVersion,
  canViewInspections,
  canManageInspectionTracking,
  inspectionTracking,
  inspectionCount = 0,
}: InspectionsEntryVisibility): boolean {
  if (apiVersion < INSPECTIONS_MIN_API_VERSION || !canViewInspections) return false;
  return Boolean(inspectionTracking) || inspectionCount > 0 || canManageInspectionTracking;
}

/**
 * Adds calendar months to an ISO date (`YYYY-MM-DD`), clamping to the end of
 * the target month (e.g. `2026-01-31` + 1 month -> `2026-02-28`).
 */
export function addMonthsIso(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return '';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx) || !Number.isFinite(day)) return '';
  if (!Number.isFinite(months) || months < 1) return '';

  const totalMonths = year * 12 + monthIdx + Math.trunc(months);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIdx = ((totalMonths % 12) + 12) % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonthIdx + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  const y = String(targetYear).padStart(4, '0');
  const m = String(targetMonthIdx + 1).padStart(2, '0');
  const d = String(clampedDay).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function defaultNextDueDate(
  inspectionDate: string,
  intervalMonths: number | null | undefined,
): string {
  if (!inspectionDate || !intervalMonths || intervalMonths < 1) return '';
  return addMonthsIso(inspectionDate, intervalMonths);
}

export type InspectionDueStatus = 'overdue' | 'due_soon' | null;

/**
 * Computes whether an inspection type's `next_due_date` is overdue or due soon
 * relative to `todayIso` (YYYY-MM-DD) and `leadDays`.
 */
export function inspectionDueStatus(
  nextDueDate: string | null | undefined,
  leadDays: number,
  todayIso: string,
): InspectionDueStatus {
  if (!nextDueDate) return null;
  const dueMs = Date.parse(`${nextDueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return null;
  const daysLeft = Math.round((dueMs - todayMs) / 86_400_000);
  if (daysLeft < 0) return 'overdue';
  if (daysLeft <= leadDays) return 'due_soon';
  return null;
}

export function inspectionResultLabel(result: string, t: TFunction): string {
  switch (result) {
    case 'passed':
      return t('inspections.results.passed');
    case 'passed_with_defects':
      return t('inspections.results.passed_with_defects');
    case 'failed':
      return t('inspections.results.failed');
    default:
      return result;
  }
}

export function inspectionResultTone(result: string): BadgeTone {
  switch (result) {
    case 'passed':
      return 'success';
    case 'passed_with_defects':
      return 'warning';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

/**
 * Returns true when a reminder is automatically managed by an inspection type
 * (cannot be manually marked done, edited, or deleted; can still be paused/resumed).
 */
export function isInspectionManagedReminder(
  reminder: Pick<Reminder, 'inspection_type_id' | 'baseline'>,
): boolean {
  return (
    reminder.inspection_type_id != null || reminder.baseline?.source === 'inspection'
  );
}
