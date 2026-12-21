import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { FindingCard } from '@/features/condition/FindingCard';
import {
  areaLabel,
  type Attachment,
  type ConditionArea,
  type ConditionMeasurements,
  GROUP_KIND,
  type MeasurementGroup,
  presentIn,
  ratingLabel,
  ratingTone,
} from '@/features/condition/helpers';
import { useConditionReport } from '@/features/condition/hooks';
import {
  useCreateConditionFinding,
  useDeleteConditionAttachment,
  useDeleteConditionReport,
} from '@/features/condition/mutations';
import { useDamageMapAccess, useDamageMarks } from '@/features/damageMap/hooks';
import { useVehicle } from '@/features/read/hooks';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

function MeasurementsBlock({
  measurements,
  groups,
}: {
  measurements: ConditionMeasurements;
  groups: MeasurementGroup[];
}) {
  const { t } = useTranslation();
  const fmt = useFormatter();

  const rows = groups.flatMap((group) => {
    const defs = presentIn(measurements, group);
    return defs.length > 0 ? [{ group, defs }] : [];
  });

  if (rows.length === 0) return null;

  return (
    <View style={styles.measureBlock}>
      <Text style={styles.subsectionTitle}>{t('condition.measurements.title')}</Text>
      {rows.map(({ group, defs }) => (
        <View key={group} style={styles.measureRow}>
          <Text style={styles.measureGroupLabel}>
            {t(`condition.measurements.groups.${group}`)}
          </Text>
          <View style={styles.measureChips}>
            {defs.map((d) => {
              const value = fmt.lengthRange(measurements[d.key] ?? 0, null, GROUP_KIND[group]);
              return (
                <Text key={d.key} style={styles.measureValue}>
                  {t('condition.measurements.value', {
                    position: t(`condition.measurements.positions.${d.position}`),
                    value,
                  })}
                </Text>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

export default function ConditionReportDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const reportId = Number(params.id);

  const canView = canSeeArea(user, 'condition_reports.view');
  const seesNotes = canSeeArea(user, 'notes.view');
  const seesAttachments = canSeeArea(user, 'attachments.view');
  const { supported: damageMapSupported } = useDamageMapAccess();

  const reportQuery = useConditionReport(reportId);
  const report = reportQuery.data;
  const vehicleId = report?.vehicle_id ?? Number.NaN;
  const vehicleQuery = useVehicle(vehicleId);
  const damageMarksQuery = useDamageMarks(vehicleId);
  const vehicle = vehicleQuery.data;

  const markIdByFinding = new Map<number, number>();
  for (const mark of damageMarksQuery.data ?? []) {
    if (mark.finding_id !== null && !markIdByFinding.has(mark.finding_id)) {
      markIdByFinding.set(mark.finding_id, mark.id);
    }
  }

  const canWrite = hasUserPermission(user, 'condition_reports.write', vehicle);
  const canDelete = hasUserPermission(user, 'condition_reports.delete', vehicle);
  const canCreateRepair = hasUserPermission(user, 'repairs.write', vehicle);

  const deleteReportMutation = useDeleteConditionReport(vehicleId, reportId);
  const createFindingMutation = useCreateConditionFinding(vehicleId, reportId);
  const deleteAttachmentMutation = useDeleteConditionAttachment(vehicleId, reportId);

  const [addingArea, setAddingArea] = useState<string | null>(null);
  const [findingDraft, setFindingDraft] = useState('');
  const [findingError, setFindingError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!canView) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('condition.title') }} />
        <EmptyState title={t('condition.title')} subtitle={t('condition.noAccess')} />
      </View>
    );
  }

  if (reportQuery.isPending && !report) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('condition.title') }} />
        <LoadingState />
      </View>
    );
  }

  const unit = vehicleDistanceUnit(vehicle);
  const screenTitle = report
    ? report.title.trim() || t('condition.untitled', { date: fmt.date(report.report_date) })
    : t('condition.title');

  const handleRefresh = () => {
    void reportQuery.refetch();
  };

  const confirmDeleteReport = () => {
    if (!report) return;
    Alert.alert(
      t('condition.deleteTitle'),
      t('condition.deleteBody', { date: fmt.date(report.report_date) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteReportMutation
              .mutateAsync()
              .then(() => {
                router.back();
              })
              .catch((err) => {
                setActionError(translateError(err));
              });
          },
        },
      ],
    );
  };

  const confirmDeleteAreaPhoto = (att: Attachment) => {
    Alert.alert(t('condition.deletePhotoTitle'), t('condition.deletePhotoBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setActionError(null);
          void deleteAttachmentMutation.mutateAsync(att.id).catch((err) => {
            setActionError(translateError(err));
          });
        },
      },
    ]);
  };

  const handleAddFinding = async (areaCode: string) => {
    if (isOffline) return;
    const trimmed = findingDraft.trim();
    if (!trimmed) {
      setFindingError(t('condition.findings.descriptionRequired'));
      return;
    }
    setFindingError(null);
    try {
      await createFindingMutation.mutateAsync({
        area: areaCode,
        body: { description: trimmed },
      });
      setFindingDraft('');
      setAddingArea(null);
    } catch (err) {
      setFindingError(translateError(err));
    }
  };

  const renderArea = (area: ConditionArea) => {
    if (!report) return null;
    const openCount = area.findings.filter((f) => !f.fixed).length;
    const isAddingHere = addingArea === area.area;

    return (
      <Card key={area.id} style={styles.areaCard} testID={`condition-area-card-${area.area}`}>
        <View style={styles.areaHeader}>
          <Text style={styles.areaTitle}>{areaLabel(area.area, t)}</Text>
          <View style={styles.badgeRow}>
            <Badge label={ratingLabel(area.rating, t)} tone={ratingTone(area.rating)} />
            {openCount > 0 ? (
              <Badge
                label={t('condition.summary.openFindings', { count: openCount })}
                tone="info"
              />
            ) : null}
          </View>
        </View>

        {area.note.trim() ? <Text style={styles.areaNote}>{area.note}</Text> : null}

        {area.area === 'tyres' ? (
          <MeasurementsBlock measurements={report.measurements} groups={['tread']} />
        ) : null}
        {area.area === 'brakes' ? (
          <MeasurementsBlock measurements={report.measurements} groups={['pad', 'disc']} />
        ) : null}

        {seesAttachments ? (
          <View style={styles.subsection}>
            <Text style={styles.subsectionTitle}>{t('condition.photos')}</Text>
            {area.attachments.length === 0 ? (
              <Text style={styles.muted}>{t('condition.noPhotos')}</Text>
            ) : (
              <View style={styles.photoGrid}>
                {area.attachments.map((att) => (
                  <View key={att.id} style={styles.areaPhotoItem}>
                    <AuthenticatedImage
                      path={att.url}
                      style={styles.areaPhotoThumb}
                      accessibilityLabel={att.caption || att.original_name}
                    />
                    {canDelete ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={isOffline || deleteAttachmentMutation.isPending}
                        onPress={() => confirmDeleteAreaPhoto(att)}
                        style={styles.photoDeleteBtn}
                        testID={`area-photo-delete-${att.id}`}
                      >
                        <Text style={styles.photoDeleteText}>{t('condition.deletePhoto')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
            {canWrite ? (
              <PhotoPickerSection
                endpoint={`/condition-reports/${report.id}/areas/${area.area}/attachments`}
                testIdPrefix={`area-photo-${area.area}`}
                onUploaded={handleRefresh}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.subsection}>
          <View style={styles.findingsHeader}>
            <Text style={styles.subsectionTitle}>{t('condition.findings.title')}</Text>
            {canWrite && !isAddingHere ? (
              <Button
                label={t('condition.findings.add')}
                variant="secondary"
                disabled={isOffline}
                onPress={() => {
                  setAddingArea(area.area);
                  setFindingDraft('');
                  setFindingError(null);
                }}
                testID={`condition-add-finding-${area.area}`}
              />
            ) : null}
          </View>

          {isAddingHere ? (
            <View style={styles.addFindingForm}>
              <Field
                label={t('condition.findings.description')}
                value={findingDraft}
                onChangeText={setFindingDraft}
                placeholder={t('condition.findings.descriptionPlaceholder')}
                multiline
                error={findingError ?? undefined}
                testID={`condition-new-finding-input-${area.area}`}
              />
              <View style={styles.actionRow}>
                <Button
                  label={t('common.save')}
                  disabled={isOffline || createFindingMutation.isPending}
                  loading={createFindingMutation.isPending}
                  onPress={() => void handleAddFinding(area.area)}
                  style={styles.actionBtn}
                  testID={`condition-new-finding-save-${area.area}`}
                />
                <Button
                  label={t('common.cancel')}
                  variant="secondary"
                  disabled={createFindingMutation.isPending}
                  onPress={() => {
                    setAddingArea(null);
                    setFindingDraft('');
                    setFindingError(null);
                  }}
                  style={styles.actionBtn}
                />
              </View>
            </View>
          ) : null}

          {area.findings.length === 0 ? (
            <Text style={styles.muted}>{t('condition.findings.none')}</Text>
          ) : (
            <View style={styles.findingsList}>
              {area.findings.map((finding) => (
                <FindingCard
                  key={finding.id}
                  vehicleId={report.vehicle_id}
                  reportId={report.id}
                  finding={finding}
                  canWrite={canWrite}
                  canDelete={canDelete}
                  canCreateRepair={canCreateRepair}
                  canViewAttachments={seesAttachments}
                  damageMapSupported={damageMapSupported}
                  linkedMarkId={markIdByFinding.get(finding.id) ?? null}
                  onChanged={handleRefresh}
                />
              ))}
            </View>
          )}
        </View>
      </Card>
    );
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={reportQuery.isRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: screenTitle }} />
      <OfflineBanner onRetry={handleRefresh} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {reportQuery.isError && !report ? (
        <ErrorState error={reportQuery.error} onRetry={handleRefresh} />
      ) : null}

      {report ? (
        <>
          <Card style={styles.heroCard}>
            <Text style={styles.heroTitle}>{screenTitle}</Text>
            <Text style={styles.heroMeta}>
              {fmt.date(report.report_date)}
              {vehicle?.has_odometer && report.odometer_km !== null
                ? ` · ${fmt.distance(report.odometer_km, unit)}`
                : ''}
            </Text>

            <View style={styles.badgeRow}>
              {report.ratings.good > 0 ? (
                <Badge
                  label={t('condition.summary.good', { count: report.ratings.good })}
                  tone={ratingTone('good')}
                />
              ) : null}
              {report.ratings.fair > 0 ? (
                <Badge
                  label={t('condition.summary.fair', { count: report.ratings.fair })}
                  tone={ratingTone('fair')}
                />
              ) : null}
              {report.ratings.poor > 0 ? (
                <Badge
                  label={t('condition.summary.poor', { count: report.ratings.poor })}
                  tone={ratingTone('poor')}
                />
              ) : null}
              {report.findings > 0 ? (
                <Badge
                  label={t('condition.summary.findingsState', {
                    count: report.findings,
                    open: report.open_findings,
                  })}
                  tone="info"
                />
              ) : null}
            </View>

            {canWrite || canDelete ? (
              <View style={styles.actionRow}>
                {canWrite ? (
                  <Button
                    label={t('common.edit')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={() =>
                      router.push({
                        pathname: '/vehicles/[id]/condition-form',
                        params: {
                          id: String(report.vehicle_id),
                          reportId: String(report.id),
                        },
                      })
                    }
                    style={styles.actionBtn}
                    testID="condition-edit-report-button"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    label={t('common.delete')}
                    variant="danger"
                    disabled={isOffline || deleteReportMutation.isPending}
                    loading={deleteReportMutation.isPending}
                    onPress={confirmDeleteReport}
                    style={styles.actionBtn}
                    testID="condition-delete-report-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          {seesNotes && report.notes.trim() ? (
            <Card style={styles.notesCard}>
              <Text style={styles.subsectionTitle}>{t('condition.fields.notes')}</Text>
              <RichText text={report.notes} />
            </Card>
          ) : null}

          {report.areas.map(renderArea)}
        </>
      ) : null}
    </ScreenScrollView>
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
  heroCard: {
    gap: spacing.sm,
  },
  heroTitle: {
    ...typography.title,
    color: colors.text,
  },
  heroMeta: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  notesCard: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: 120,
  },
  areaCard: {
    gap: spacing.md,
  },
  areaHeader: {
    gap: spacing.xs,
  },
  areaTitle: {
    ...typography.heading,
    color: colors.text,
  },
  areaNote: {
    ...typography.body,
    color: colors.text,
  },
  subsection: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  subsectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  muted: {
    ...typography.caption,
    color: colors.textMuted,
  },
  measureBlock: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  measureRow: {
    gap: spacing.xs,
  },
  measureGroupLabel: {
    ...typography.bodyStrong,
    color: colors.textSecondary,
  },
  measureChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  measureValue: {
    ...typography.body,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  areaPhotoItem: {
    gap: spacing.xs,
    width: 112,
  },
  areaPhotoThumb: {
    width: 112,
    height: 84,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  photoDeleteBtn: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xs,
  },
  photoDeleteText: {
    ...typography.caption,
    color: colors.danger,
  },
  findingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  addFindingForm: {
    gap: spacing.sm,
  },
  findingsList: {
    gap: spacing.md,
  },
});
