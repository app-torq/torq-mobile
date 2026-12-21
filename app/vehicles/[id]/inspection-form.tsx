import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import type { components } from '@/api/schema';
import { canSeeArea, useAuth } from '@/auth';
import {
  defaultNextDueDate,
  type Inspection,
  INSPECTION_RESULTS,
  type InspectionInput,
  type InspectionResult,
  inspectionResultLabel,
  type InspectionType,
  MAX_INSPECTION_DEFECTS,
} from '@/features/inspections/helpers';
import { useInspection, useInspectionTypes } from '@/features/inspections/hooks';
import { useCreateInspection, useReplaceInspection } from '@/features/inspections/mutations';
import { useVehicle } from '@/features/read/hooks';
import { todayIsoDate } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { distanceField, readDistance } from '@/lib/format';
import { prefsFromUser, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  LoadingState,
  radius,
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  type SelectOption,
  typography,
} from '@/theme';

type Vehicle = components['schemas']['Vehicle'];

interface DefectDraft {
  key: string;
  id?: number;
  description: string;
}

interface InspectionFormInnerProps {
  vehicleId: number;
  vehicle?: Vehicle;
  types: InspectionType[];
  existing?: Inspection;
  initialTypeId?: number | null;
}

function InspectionFormInner({
  vehicleId,
  vehicle: v,
  types,
  existing,
  initialTypeId,
}: InspectionFormInnerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const isEdit = Boolean(existing);
  const showNotes = canSeeArea(user, 'notes.view');
  const unit = vehicleDistanceUnit(v);
  const prefs = prefsFromUser(user);

  const createInspection = useCreateInspection(vehicleId);
  const replaceInspection = useReplaceInspection(vehicleId, existing?.id ?? 0);

  const defaultType =
    (existing
      ? types.find((item) => item.id === existing.inspection_type_id)
      : initialTypeId != null && Number.isFinite(initialTypeId)
        ? types.find((item) => item.id === initialTypeId)
        : undefined) ?? types[0];

  const initialDate = existing?.inspection_date ?? todayIsoDate();
  const initialOdoField = useMemo(
    () => distanceField(existing?.odometer_km ?? null, unit, prefs.numberFormat),
    // Computed once per form mount (component is keyed by existing?.id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const computedDefaultDue = defaultNextDueDate(initialDate, defaultType?.interval_months);

  const [selectedTypeId, setSelectedTypeId] = useState<string>(
    existing
      ? String(existing.inspection_type_id)
      : defaultType
        ? String(defaultType.id)
        : '',
  );
  const [inspectionDate, setInspectionDate] = useState<string>(initialDate);
  const [odometerText, setOdometerText] = useState<string>(initialOdoField.text);
  const [result, setResult] = useState<InspectionResult>(
    existing && INSPECTION_RESULTS.includes(existing.result as InspectionResult)
      ? (existing.result as InspectionResult)
      : 'passed',
  );
  const [defects, setDefects] = useState<DefectDraft[]>(
    existing
      ? existing.defects.map((d) => ({
          key: `existing-${d.id}`,
          id: d.id,
          description: d.description,
        }))
      : [],
  );
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');
  const [nextDueDate, setNextDueDate] = useState<string>(
    existing ? (existing.next_due_date ?? '') : computedDefaultDue,
  );
  const [dueEdited, setDueEdited] = useState<boolean>(
    existing ? (existing.next_due_date ?? '') !== computedDefaultDue : false,
  );
  const [error, setError] = useState<string | null>(null);

  const typeOptions: SelectOption<string>[] = useMemo(
    () =>
      types.map((item) => ({
        value: String(item.id),
        label: item.name,
      })),
    [types],
  );

  const selectedType = useMemo(
    () => types.find((item) => String(item.id) === selectedTypeId),
    [types, selectedTypeId],
  );

  const busy = createInspection.isPending || replaceInspection.isPending;

  const handleSelectType = (nextTypeId: string) => {
    setSelectedTypeId(nextTypeId);
    if (!dueEdited) {
      const nextType = types.find((item) => String(item.id) === nextTypeId);
      setNextDueDate(defaultNextDueDate(inspectionDate, nextType?.interval_months));
    }
  };

  const handleDateChange = (nextDate: string) => {
    setInspectionDate(nextDate);
    if (!dueEdited) {
      setNextDueDate(defaultNextDueDate(nextDate, selectedType?.interval_months));
    }
  };

  const handleNextDueChange = (value: string) => {
    setNextDueDate(value);
    setDueEdited(true);
  };

  const handleAddDefect = () => {
    if (defects.length >= MAX_INSPECTION_DEFECTS) return;
    setDefects((prev) => [
      ...prev,
      { key: `new-${Date.now()}-${prev.length}`, description: '' },
    ]);
  };

  const handleDefectChange = (key: string, description: string) => {
    setDefects((prev) => prev.map((d) => (d.key === key ? { ...d, description } : d)));
  };

  const handleRemoveDefect = (key: string) => {
    setDefects((prev) => prev.filter((d) => d.key !== key));
  };

  const handleSave = async () => {
    setError(null);
    const parsedTypeId = Number(selectedTypeId);
    if (!Number.isFinite(parsedTypeId) || parsedTypeId <= 0) {
      setError(t('inspections.form.validationType'));
      return;
    }
    const trimmedDate = inspectionDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setError(t('inspections.form.validationDate'));
      return;
    }

    const trimmedDue = nextDueDate.trim();
    if (trimmedDue.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDue)) {
      setError(t('inspections.form.validationDate'));
      return;
    }

    const odometerKm = v?.has_odometer
      ? readDistance(odometerText, initialOdoField, unit, prefs.numberFormat)
      : undefined;

    const cleanedDefects = defects
      .map((d) => ({
        ...(d.id !== undefined ? { id: d.id } : {}),
        description: d.description.trim(),
      }))
      .filter((d) => d.description.length > 0);

    const payload: InspectionInput = {
      inspection_type_id: parsedTypeId,
      inspection_date: trimmedDate,
      result,
      next_due_date: trimmedDue.length > 0 ? trimmedDue : null,
      defects: cleanedDefects,
      ...(v?.has_odometer ? { odometer_km: odometerKm } : {}),
      ...(showNotes ? { notes: notes.trim() } : {}),
    };

    try {
      if (isEdit) {
        await replaceInspection.mutateAsync(payload);
        router.back();
      } else {
        const created = await createInspection.mutateAsync(payload);
        router.replace({
          pathname: '/inspections/[id]',
          params: { id: String(created.id) },
        });
      }
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Card style={styles.card}>
        {error ? (
          <Text style={styles.errorText} accessibilityRole="alert" testID="inspection-form-error">
            {error}
          </Text>
        ) : null}

        <SelectModal
          label={t('inspections.form.type')}
          placeholder={t('inspections.form.type')}
          value={selectedTypeId || null}
          options={typeOptions}
          onSelect={handleSelectType}
          testID="inspection-type-select"
        />

        <Field
          label={t('inspections.form.date')}
          value={inspectionDate}
          onChangeText={handleDateChange}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
          testID="inspection-date-input"
        />

        {v?.has_odometer ? (
          <Field
            label={`${t('inspections.form.odometer')} (${unit})`}
            value={odometerText}
            onChangeText={setOdometerText}
            keyboardType="numeric"
            hint={
              v.current_odometer_km != null
                ? t('inspections.form.odometerHint', {
                    value: fmt.distance(v.current_odometer_km, unit),
                  })
                : undefined
            }
            testID="inspection-odometer-input"
          />
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{t('inspections.form.result')}</Text>
          <View style={styles.resultRow}>
            {INSPECTION_RESULTS.map((option) => {
              const active = result === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setResult(option)}
                  style={[styles.resultChip, active && styles.resultChipActive]}
                  testID={`inspection-result-${option}`}
                >
                  <Text style={[styles.resultChipText, active && styles.resultChipTextActive]}>
                    {inspectionResultLabel(option, t)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Field
          label={t('inspections.form.nextDue')}
          value={nextDueDate}
          onChangeText={handleNextDueChange}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
          hint={t('inspections.form.nextDueHint')}
          testID="inspection-next-due-input"
        />

        <View style={styles.fieldGroup}>
          <View style={styles.defectsHeader}>
            <Text style={styles.fieldLabel}>{t('inspections.defects.title')}</Text>
            {defects.length < MAX_INSPECTION_DEFECTS ? (
              <Button
                label={t('inspections.defects.add')}
                variant="secondary"
                onPress={handleAddDefect}
                testID="inspection-add-defect-button"
              />
            ) : null}
          </View>

          {defects.length === 0 ? (
            <Text style={styles.muted}>{t('inspections.defects.none')}</Text>
          ) : (
            <View style={styles.defectsList}>
              {defects.map((defect, index) => (
                <View key={defect.key} style={styles.defectRow}>
                  <View style={styles.defectField}>
                    <Field
                      label={t('inspections.defects.label', { n: index + 1 })}
                      value={defect.description}
                      onChangeText={(text) => handleDefectChange(defect.key, text)}
                      maxLength={300}
                      testID={`inspection-defect-input-${index}`}
                    />
                  </View>
                  <Button
                    label={t('common.delete')}
                    variant="ghost"
                    onPress={() => handleRemoveDefect(defect.key)}
                    accessibilityLabel={t('inspections.defects.remove', { n: index + 1 })}
                    testID={`inspection-defect-remove-${index}`}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {showNotes ? (
          <Field
            label={t('inspections.form.notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            maxLength={5000}
            style={styles.notesInput}
            testID="inspection-notes-input"
          />
        ) : null}

        <View style={styles.actions}>
          <Button
            label={t('common.cancel')}
            variant="ghost"
            disabled={busy}
            onPress={() => router.back()}
            style={styles.actionBtn}
          />
          <Button
            label={busy ? t('common.saving') : t('common.save')}
            disabled={isOffline || busy}
            loading={busy}
            onPress={() => void handleSave()}
            style={styles.actionBtn}
            testID="inspection-save-button"
          />
        </View>
      </Card>
    </ScreenScrollView>
  );
}

export default function InspectionFormScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{
    id: string;
    inspectionId?: string;
    typeId?: string;
  }>();
  const vehicleId = Number(params.id);
  const inspectionId = params.inspectionId ? Number(params.inspectionId) : null;
  const isEdit = inspectionId !== null && Number.isFinite(inspectionId) && inspectionId > 0;
  const initialTypeId = params.typeId ? Number(params.typeId) : null;

  const vehicleQuery = useVehicle(vehicleId);
  const typesQuery = useInspectionTypes(vehicleId);
  const inspectionQuery = useInspection(isEdit ? inspectionId : Number.NaN);

  const title = isEdit ? t('inspections.form.editTitle') : t('inspections.form.addTitle');
  const ready = !typesQuery.isPending && (!isEdit || Boolean(inspectionQuery.data));

  if (!ready) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title }} />
        <LoadingState />
      </View>
    );
  }

  const existing = isEdit ? inspectionQuery.data : undefined;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title }} />
      <InspectionFormInner
        key={existing ? `edit-${existing.id}` : `new-${initialTypeId ?? ''}`}
        vehicleId={vehicleId}
        vehicle={vehicleQuery.data}
        types={typesQuery.data ?? []}
        existing={existing}
        initialTypeId={initialTypeId}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
  },
  card: {
    gap: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  resultRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  resultChip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
  },
  resultChipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.warningSurface,
  },
  resultChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  resultChipTextActive: {
    color: colors.accent,
  },
  defectsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  defectsList: {
    gap: spacing.sm,
  },
  defectRow: {
    gap: spacing.xs,
  },
  defectField: {
    flex: 1,
  },
  notesInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  muted: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
});
