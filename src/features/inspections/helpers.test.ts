import {
  addMonthsIso,
  defaultNextDueDate,
  INSPECTIONS_MIN_API_VERSION,
  inspectionDueStatus,
  inspectionResultTone,
  isInspectionManagedReminder,
  shouldShowInspectionsEntry,
} from './helpers';

describe('inspections helpers', () => {
  describe('shouldShowInspectionsEntry', () => {
    it('returns false below API level 37 or without inspections.view', () => {
      expect(
        shouldShowInspectionsEntry({
          apiVersion: INSPECTIONS_MIN_API_VERSION - 1,
          canViewInspections: true,
          canManageInspectionTracking: true,
          inspectionTracking: true,
          inspectionCount: 3,
        }),
      ).toBe(false);

      expect(
        shouldShowInspectionsEntry({
          apiVersion: INSPECTIONS_MIN_API_VERSION,
          canViewInspections: false,
          canManageInspectionTracking: true,
          inspectionTracking: true,
          inspectionCount: 3,
        }),
      ).toBe(false);
    });

    it('returns true when tracking is on, inspections exist, or manage is granted', () => {
      expect(
        shouldShowInspectionsEntry({
          apiVersion: 37,
          canViewInspections: true,
          canManageInspectionTracking: false,
          inspectionTracking: true,
          inspectionCount: 0,
        }),
      ).toBe(true);

      expect(
        shouldShowInspectionsEntry({
          apiVersion: 37,
          canViewInspections: true,
          canManageInspectionTracking: false,
          inspectionTracking: false,
          inspectionCount: 1,
        }),
      ).toBe(true);

      expect(
        shouldShowInspectionsEntry({
          apiVersion: 37,
          canViewInspections: true,
          canManageInspectionTracking: true,
          inspectionTracking: false,
          inspectionCount: 0,
        }),
      ).toBe(true);

      expect(
        shouldShowInspectionsEntry({
          apiVersion: 37,
          canViewInspections: true,
          canManageInspectionTracking: false,
          inspectionTracking: false,
          inspectionCount: 0,
        }),
      ).toBe(false);
    });
  });

  describe('addMonthsIso & defaultNextDueDate', () => {
    it('adds calendar months and clamps to end of target month', () => {
      expect(addMonthsIso('2026-01-31', 1)).toBe('2026-02-28');
      expect(addMonthsIso('2024-01-31', 1)).toBe('2024-02-29');
      expect(addMonthsIso('2026-03-15', 24)).toBe('2028-03-15');
      expect(addMonthsIso('2026-11-30', 3)).toBe('2027-02-28');
    });

    it('returns empty string for invalid inputs', () => {
      expect(addMonthsIso('not-a-date', 12)).toBe('');
      expect(defaultNextDueDate('2026-03-15', null)).toBe('');
      expect(defaultNextDueDate('2026-03-15', 0)).toBe('');
    });
  });

  describe('inspectionDueStatus', () => {
    it('classifies overdue, due_soon, and upcoming dates', () => {
      expect(inspectionDueStatus('2026-12-20', 30, '2026-12-21')).toBe('overdue');
      expect(inspectionDueStatus('2026-12-21', 30, '2026-12-21')).toBe('due_soon');
      expect(inspectionDueStatus('2027-01-20', 30, '2026-12-21')).toBe('due_soon');
      expect(inspectionDueStatus('2027-01-21', 30, '2026-12-21')).toBeNull();
      expect(inspectionDueStatus(null, 30, '2026-12-21')).toBeNull();
    });
  });

  describe('inspectionResultTone', () => {
    it('maps results to badge tones', () => {
      expect(inspectionResultTone('passed')).toBe('success');
      expect(inspectionResultTone('passed_with_defects')).toBe('warning');
      expect(inspectionResultTone('failed')).toBe('danger');
      expect(inspectionResultTone('unknown')).toBe('neutral');
    });
  });

  describe('isInspectionManagedReminder', () => {
    it('detects inspection_type_id or inspection baseline source', () => {
      expect(
        isInspectionManagedReminder({
          inspection_type_id: 4,
          baseline: { source: 'start', date: '2026-01-01', odometer_km: 0, hours: null },
        }),
      ).toBe(true);

      expect(
        isInspectionManagedReminder({
          inspection_type_id: null,
          baseline: { source: 'inspection', date: '2026-01-01', odometer_km: 0, hours: null },
        }),
      ).toBe(true);

      expect(
        isInspectionManagedReminder({
          inspection_type_id: null,
          baseline: { source: 'service_log', date: '2026-01-01', odometer_km: 10000, hours: null },
        }),
      ).toBe(false);
    });
  });
});
