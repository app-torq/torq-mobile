import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, useAuth } from '@/auth';
import {
  CONDITION_AREAS,
  CONDITION_RATINGS,
  type ConditionAreaCode,
  type ConditionMeasurementsInput,
  type ConditionRating,
  type ConditionReport,
  type ConditionReportInput,
  defOf,
  formKeysFor,
  GROUP_KIND,
  GROUP_MAX_MM,
  isMeasurementInRange,
  MEASUREMENT_DEFS,
  type MeasurementGroup,
  type MeasurementKey,
  normalizeRating,
} from '@/features/condition/helpers';
import { useConditionReport } from '@/features/condition/hooks';
import {
  useCreateConditionReport,
  useReplaceConditionReport,
} from '@/features/condition/mutations';
import { useVehicle } from '@/features/read/hooks';
import { todayIsoDate } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import {
  distanceField,
  type MetricField,
  metricField,
  readDistance,
  readMetricField,
} from '@/lib/format';
import { LENGTH } from '@/lib/units';
import {
  prefsFromUser,
  useFormatter,
  vehicleDistanceUnit,
} from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  ErrorState,
  Field,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
  useMarkdownHint,
} from '@/theme';

type AreaDraft = { rating: ConditionRating; note: string };

interface ConditionFormInnerProps {
  vehicleId: number;
  vehicleType: string;
  hasOdometer: boolean;
  currentOdometerKm: number;
  odometerUnit: 'km' | 'mi';
  report?: ConditionReport;
}

function ConditionFormInner({
  vehicleId,
  vehicleType,
  hasOdometer,
  currentOdometerKm,
  odometerUnit,
  report,
}: ConditionFormInnerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();

  const prefs = prefsFromUser(user);
  const nf = prefs.numberFormat;
  const lengthUnit = prefs.lengthUnit ?? 'mm';
  const seesNotes = canSeeArea(user, 'notes.view');
  const formKeys = useMemo(() => formKeysFor(vehicleType), [vehicleType]);

  const specOf = (k: MeasurementKey) => LENGTH[GROUP_KIND[defOf(k).group]][lengthUnit];

  const [reportDate, setReportDate] = useState(report?.report_date ?? todayIsoDate());
  const [initialOdometer] = useState(() =>
    distanceField(report ? report.odometer_km : currentOdometerKm, odometerUnit, nf),
  );
  const [odometerText, setOdometerText] = useState(initialOdometer.text);
  const [title, setTitle] = useState(report?.title ?? '');
  const [notes, setNotes] = useState(report?.notes ?? '');

  const [areas, setAreas] = useState<Record<ConditionAreaCode, AreaDraft>>(() => {
    const init = {} as Record<ConditionAreaCode, AreaDraft>;
    for (const code of CONDITION_AREAS) {
      const existing = report?.areas.find((a) => a.area === code);
      init[code] = {
        rating: existing ? normalizeRating(existing.rating) : 'not_checked',
        note: existing?.note ?? '',
      };
    }
    return init;
  });

  const [initialMeasures] = useState<Record<MeasurementKey, MetricField>>(() => {
    const out = {} as Record<MeasurementKey, MetricField>;
    for (const def of MEASUREMENT_DEFS) {
      out[def.key] = metricField(report?.measurements[def.key], specOf(def.key), nf);
    }
    return out;
  });

  const [measures, setMeasures] = useState<Record<MeasurementKey, string>>(() => {
    const out = {} as Record<MeasurementKey, string>;
    for (const def of MEASUREMENT_DEFS) {
      out[def.key] = initialMeasures[def.key].text;
    }
    return out;
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const createMutation = useCreateConditionReport(vehicleId);
  const replaceMutation = useReplaceConditionReport(vehicleId, report?.id ?? 0);
  const saving = createMutation.isPending || replaceMutation.isPending;

  const setArea = (code: ConditionAreaCode, patch: Partial<AreaDraft>) => {
    setAreas((prev) => ({ ...prev, [code]: { ...prev[code], ...patch } }));
  };

  const handleSubmit = async () => {
    if (isOffline) return;
    setSubmitError(null);
    const errs: Record<string, string> = {};

    const trimmedDate = reportDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      errs.report_date = t('condition.validation.dateRequired');
    }

    let km: number | null = null;
    if (hasOdometer && odometerText.trim() !== '') {
      km = readDistance(odometerText, initialOdometer, odometerUnit, nf);
      if (km === null) {
        errs.odometer_km = t('condition.validation.invalidNumber');
      }
    }

    const measurementsPayload: ConditionMeasurementsInput = {};
    for (const def of MEASUREMENT_DEFS) {
      if (!formKeys.includes(def.key)) {
        if (report) {
          measurementsPayload[def.key] = report.measurements[def.key];
        }
        continue;
      }
      const val = readMetricField(
        measures[def.key],
        initialMeasures[def.key],
        specOf(def.key),
        nf,
        false,
      );
      if (val === undefined) {
        errs[`measurements.${def.key}`] = t('condition.validation.invalidNumber');
      } else if (val !== null && !isMeasurementInRange(val, def.group)) {
        const maxDisplay = fmt.lengthRange(GROUP_MAX_MM[def.group], null, GROUP_KIND[def.group]);
        errs[`measurements.${def.key}`] = t('condition.validation.outOfRange', {
          max: maxDisplay,
        });
      } else if (report || val !== null) {
        measurementsPayload[def.key] = val;
      }
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const body: ConditionReportInput = {
      report_date: trimmedDate,
      odometer_km: hasOdometer ? km : (report?.odometer_km ?? null),
      title: title.trim(),
      ...(seesNotes ? { notes } : {}),
      areas: CONDITION_AREAS.map((code) => ({
        area: code,
        rating: areas[code].rating,
        note: areas[code].note,
      })),
      ...(report || Object.keys(measurementsPayload).length > 0
        ? { measurements: measurementsPayload }
        : {}),
    };

    try {
      if (report) {
        await replaceMutation.mutateAsync(body);
        router.back();
      } else {
        const saved = await createMutation.mutateAsync(body);
        router.replace({
          pathname: '/condition-reports/[id]',
          params: { id: String(saved.id) },
        });
      }
    } catch (err) {
      setSubmitError(translateError(err));
    }
  };

  const renderMeasurementGroup = (group: MeasurementGroup) => {
    const keys = formKeys.filter((k) => defOf(k).group === group);
    const kind = GROUP_KIND[group];
    const unitLabel = t(`units.${LENGTH[kind][lengthUnit].label}`);
    const rangeText = fmt.lengthRange(0, GROUP_MAX_MM[group], kind);

    return (
      <View key={group} style={styles.measureGroup}>
        <Text style={styles.measureGroupTitle}>{t(`condition.measurements.groups.${group}`)}</Text>
        <Text style={styles.measureHint}>
          {t('condition.measurements.rangeHint', { range: rangeText })}
        </Text>
        <View style={styles.measureGrid}>
          {keys.map((k) => {
            const def = defOf(k);
            const posLabel = t(`condition.measurements.positions.${def.position}`);
            return (
              <View key={k} style={styles.measureFieldWrap}>
                <Field
                  label={`${posLabel} (${unitLabel})`}
                  value={measures[k]}
                  onChangeText={(text) => setMeasures((prev) => ({ ...prev, [k]: text }))}
                  keyboardType="decimal-pad"
                  error={fieldErrors[`measurements.${k}`]}
                  testID={`condition-measure-${k}`}
                />
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <ScreenScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{ title: report ? t('condition.edit') : t('condition.add') }}
      />
      <OfflineBanner />

      {submitError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{submitError}</Text>
        </Card>
      ) : null}

      <Card style={styles.formCard}>
        <Field
          label={t('condition.fields.date')}
          value={reportDate}
          onChangeText={setReportDate}
          placeholder="YYYY-MM-DD"
          error={fieldErrors.report_date}
          testID="condition-form-date"
        />
        {hasOdometer ? (
          <Field
            label={`${t('condition.fields.odometer')} (${t(`units.${odometerUnit}`)})`}
            value={odometerText}
            onChangeText={setOdometerText}
            keyboardType="number-pad"
            hint={t('condition.fields.odometerHint', {
              value: fmt.distance(currentOdometerKm, odometerUnit),
            })}
            error={fieldErrors.odometer_km}
            testID="condition-form-odometer"
          />
        ) : null}
        <Field
          label={t('condition.fields.title')}
          value={title}
          onChangeText={setTitle}
          placeholder={t('condition.fields.titlePlaceholder')}
          maxLength={120}
          testID="condition-form-title"
        />
        {seesNotes ? (
          <Field
            label={t('condition.fields.notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            hint={markdownHint}
            testID="condition-form-notes"
          />
        ) : null}
      </Card>

      <Text style={styles.sectionTitle}>{t('condition.fields.areas')}</Text>

      {CONDITION_AREAS.map((code) => {
        const areaName = t(`condition.areas.${code}`);
        const current = areas[code];
        return (
          <Card key={code} style={styles.areaCard}>
            <Text style={styles.areaTitle}>{areaName}</Text>
            <View
              style={styles.ratingGrid}
              accessibilityLabel={t('condition.fields.ratingOf', { area: areaName })}
            >
              {CONDITION_RATINGS.map((rating) => {
                const selected = current.rating === rating;
                return (
                  <Pressable
                    key={rating}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setArea(code, { rating })}
                    style={[
                      styles.ratingChip,
                      selected && styles.ratingChipActive,
                      selected && rating === 'good' && styles.ratingGood,
                      selected && rating === 'fair' && styles.ratingFair,
                      selected && rating === 'poor' && styles.ratingPoor,
                    ]}
                    testID={`condition-area-${code}-rating-${rating}`}
                  >
                    <Text
                      style={[
                        styles.ratingChipText,
                        selected && styles.ratingChipTextActive,
                      ]}
                    >
                      {t(`condition.ratings.${rating}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label={t('condition.fields.areaNote')}
              value={current.note}
              onChangeText={(note) => setArea(code, { note })}
              multiline
              maxLength={2000}
              accessibilityLabel={t('condition.fields.noteOf', { area: areaName })}
              testID={`condition-area-${code}-note`}
            />
            {code === 'tyres' ? renderMeasurementGroup('tread') : null}
            {code === 'brakes' ? (
              <>
                {renderMeasurementGroup('pad')}
                {renderMeasurementGroup('disc')}
              </>
            ) : null}
          </Card>
        );
      })}

      <Button
        label={saving ? t('common.saving') : t('common.save')}
        disabled={isOffline || saving}
        loading={saving}
        onPress={() => void handleSubmit()}
        testID="condition-form-submit"
      />
    </ScreenScrollView>
  );
}

export default function ConditionFormScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; reportId?: string }>();
  const vehicleId = Number(params.id);
  const reportId = params.reportId ? Number(params.reportId) : Number.NaN;
  const isEdit = Number.isFinite(reportId) && reportId > 0;

  const vehicleQuery = useVehicle(vehicleId);
  const reportQuery = useConditionReport(isEdit ? reportId : Number.NaN);

  if (
    (vehicleQuery.isPending && !vehicleQuery.data) ||
    (isEdit && reportQuery.isPending && !reportQuery.data)
  ) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: isEdit ? t('condition.edit') : t('condition.add') }} />
        <LoadingState />
      </View>
    );
  }

  if (vehicleQuery.isError && !vehicleQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: isEdit ? t('condition.edit') : t('condition.add') }} />
        <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
      </View>
    );
  }

  if (isEdit && reportQuery.isError && !reportQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('condition.edit') }} />
        <ErrorState error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />
      </View>
    );
  }

  const v = vehicleQuery.data;
  if (!v) return null;

  return (
    <ConditionFormInner
      key={isEdit ? `edit-${reportId}` : `new-${vehicleId}`}
      vehicleId={vehicleId}
      vehicleType={v.vehicle_type}
      hasOdometer={v.has_odometer}
      currentOdometerKm={v.current_odometer_km}
      odometerUnit={vehicleDistanceUnit(v)}
      report={isEdit ? reportQuery.data : undefined}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  formCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.text,
  },
  areaCard: {
    gap: spacing.md,
  },
  areaTitle: {
    ...typography.heading,
    color: colors.text,
  },
  ratingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  ratingChip: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: touchTarget.min,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  ratingChipActive: {
    borderColor: colors.textSecondary,
    backgroundColor: colors.surfaceElevated,
  },
  ratingGood: {
    borderColor: colors.success,
    backgroundColor: colors.successSurface,
  },
  ratingFair: {
    borderColor: colors.warning,
    backgroundColor: colors.warningSurface,
  },
  ratingPoor: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerSurface,
  },
  ratingChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  ratingChipTextActive: {
    color: colors.text,
  },
  measureGroup: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  measureGroupTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  measureHint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  measureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  measureFieldWrap: {
    flexBasis: '47%',
    flexGrow: 1,
  },
});
