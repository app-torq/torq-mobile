import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  downloadAndShareAttachment,
  formatFileSize,
  isInlineImageMime,
} from '@/features/export/downloadAttachment';
import {
  type InspectionDefect,
  inspectionResultLabel,
  inspectionResultTone,
} from '@/features/inspections/helpers';
import { useInspection } from '@/features/inspections/hooks';
import {
  useCreateRepairFromDefect,
  useDeleteInspection,
  useDeleteInspectionAttachment,
} from '@/features/inspections/mutations';
import { useVehicle } from '@/features/read/hooks';
import { repairStatusLabel, repairStatusTone } from '@/features/read/labels';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  Card,
  colors,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function InspectionDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, serverUrl, token, userAgent } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const inspectionId = Number(params.id);

  const inspectionQuery = useInspection(inspectionId);
  const inspection = inspectionQuery.data;
  const vehicleId = inspection?.vehicle_id ?? Number.NaN;
  const vehicleQuery = useVehicle(vehicleId);
  const v = vehicleQuery.data;

  const deleteInspection = useDeleteInspection(vehicleId, inspectionId);
  const createRepairFromDefect = useCreateRepairFromDefect(vehicleId, inspectionId);
  const deleteAttachment = useDeleteInspectionAttachment(vehicleId, inspectionId);

  const [actionError, setActionError] = useState<string | null>(null);
  const [creatingRepairForDefectId, setCreatingRepairForDefectId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  if (inspectionQuery.isPending && !inspection) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('inspections.title') }} />
        <LoadingState />
      </View>
    );
  }

  const title = inspection
    ? t('inspections.detailTitle', {
        type: inspection.inspection_type_name,
        date: fmt.date(inspection.inspection_date),
      })
    : t('inspections.title');

  const inspectionTracking = v ? Boolean(v.inspection_tracking) : true;
  const canWrite = hasUserPermission(user, 'inspections.write', v);
  const canDelete = hasUserPermission(user, 'inspections.delete', v);
  const canWriteRepairs = hasUserPermission(user, 'repairs.write', v);
  const showRepairs = canSeeArea(user, 'repairs.view');
  const showNotes = canSeeArea(user, 'notes.view');
  const showAttachments = canSeeArea(user, 'attachments.view');
  const writesEnabled = inspectionTracking && !isOffline;
  const unit = vehicleDistanceUnit(v);

  const handleDeleteInspection = () => {
    if (!inspection) return;
    Alert.alert(
      t('inspections.deleteTitle'),
      t('inspections.deleteBody', {
        type: inspection.inspection_type_name,
        date: fmt.date(inspection.inspection_date),
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteInspection
              .mutateAsync()
              .then(() => {
                router.back();
              })
              .catch((err: unknown) => {
                setActionError(translateError(err));
              });
          },
        },
      ],
    );
  };

  const handleCreateRepair = async (defect: InspectionDefect) => {
    setActionError(null);
    setCreatingRepairForDefectId(defect.id);
    try {
      await createRepairFromDefect.mutateAsync(defect.id);
    } catch (err) {
      setActionError(translateError(err));
      void inspectionQuery.refetch();
    } finally {
      setCreatingRepairForDefectId(null);
    }
  };

  const handleDownloadAttachment = async (
    att: NonNullable<typeof inspection>['attachments'][number],
  ) => {
    if (!serverUrl || !token || isOffline) return;
    setActionError(null);
    setDownloadingId(att.id);
    try {
      await downloadAndShareAttachment({
        serverUrl,
        token,
        userAgent,
        path: att.url,
        attachmentId: att.id,
        originalName: att.original_name,
        mimeType: att.mime_type,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'SHARING_UNAVAILABLE') {
        setActionError(t('write.export.sharingUnavailable'));
      } else {
        setActionError(translateError(err));
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteAttachment = (attachmentId: number) => {
    Alert.alert(t('inspections.deleteAttachmentTitle'), t('inspections.deleteAttachmentBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setActionError(null);
          void deleteAttachment.mutateAsync(attachmentId).catch((err: unknown) => {
            setActionError(translateError(err));
          });
        },
      },
    ]);
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={inspectionQuery.isRefetching}
          onRefresh={() => void inspectionQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title }} />
      <OfflineBanner onRetry={() => void inspectionQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert" testID="inspection-detail-error">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {inspectionQuery.isError && !inspection ? (
        <ErrorState
          error={inspectionQuery.error}
          onRetry={() => void inspectionQuery.refetch()}
        />
      ) : null}

      {inspection ? (
        <>
          {!inspectionTracking ? (
            <Card style={styles.noticeCard}>
              <Text style={styles.noticeText} testID="inspection-detail-tracking-off">
                {t('inspections.trackingOffNotice')}
              </Text>
            </Card>
          ) : null}

          <Card style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.title}>{title}</Text>
              <Badge
                label={inspectionResultLabel(inspection.result, t)}
                tone={inspectionResultTone(inspection.result)}
              />
            </View>

            <View style={styles.metaList}>
              {v?.has_odometer && inspection.odometer_km != null ? (
                <Text style={styles.metaText}>
                  {t('inspections.form.odometer')}: {fmt.distance(inspection.odometer_km, unit)}
                </Text>
              ) : null}
              <Text style={styles.metaText}>
                {t('inspections.nextDue')}:{' '}
                {inspection.next_due_date
                  ? fmt.date(inspection.next_due_date)
                  : t('inspections.none')}
              </Text>
            </View>

            {(canWrite || canDelete) && inspectionTracking ? (
              <View style={styles.heroActions}>
                {canWrite ? (
                  <Button
                    label={t('common.edit')}
                    variant="secondary"
                    disabled={!writesEnabled}
                    onPress={() =>
                      router.push({
                        pathname: '/vehicles/[id]/inspection-form',
                        params: {
                          id: String(inspection.vehicle_id),
                          inspectionId: String(inspection.id),
                        },
                      })
                    }
                    style={styles.actionBtn}
                    testID="inspection-edit-button"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    label={t('common.delete')}
                    variant="ghost"
                    disabled={!writesEnabled || deleteInspection.isPending}
                    onPress={handleDeleteInspection}
                    style={styles.actionBtn}
                    testID="inspection-delete-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('inspections.defects.title')}
            </Text>
            {inspection.defects.length === 0 ? (
              <Card>
                <Text style={styles.muted}>{t('inspections.defects.none')}</Text>
              </Card>
            ) : (
              <View style={styles.list}>
                {inspection.defects.map((defect) => (
                  <Card
                    key={defect.id}
                    style={styles.defectCard}
                    testID={`inspection-defect-card-${defect.id}`}
                  >
                    <Text style={styles.defectDescription}>{defect.description}</Text>

                    {defect.repair && showRepairs ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/repairs/[id]',
                            params: { id: String(defect.repair!.id) },
                          })
                        }
                        style={styles.linkedRepairRow}
                        testID={`inspection-defect-repair-link-${defect.id}`}
                      >
                        <Text style={styles.linkedRepairTitle}>{defect.repair.title}</Text>
                        <Badge
                          label={repairStatusLabel(defect.repair.status, t)}
                          tone={repairStatusTone(defect.repair.status)}
                        />
                      </Pressable>
                    ) : defect.repair_id === null &&
                      canWrite &&
                      canWriteRepairs &&
                      inspectionTracking ? (
                      <Button
                        label={t('inspections.defects.createRepair')}
                        variant="secondary"
                        disabled={!writesEnabled || creatingRepairForDefectId !== null}
                        loading={creatingRepairForDefectId === defect.id}
                        onPress={() => void handleCreateRepair(defect)}
                        testID={`inspection-defect-create-repair-${defect.id}`}
                      />
                    ) : null}
                  </Card>
                ))}
              </View>
            )}
          </View>

          {showNotes && inspection.notes ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                {t('inspections.form.notes')}
              </Text>
              <Card>
                <RichText text={inspection.notes} />
              </Card>
            </View>
          ) : null}

          {showAttachments ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                {t('inspections.files')}
              </Text>

              {inspection.attachments.length > 0 ? (
                <View style={styles.list}>
                  {inspection.attachments.map((att) => {
                    const inlineImage = isInlineImageMime(att.mime_type);
                    return (
                      <Card
                        key={att.id}
                        style={styles.attachmentCard}
                        testID={`inspection-attachment-${att.id}`}
                      >
                        {inlineImage ? (
                          <AuthenticatedImage
                            path={att.url}
                            style={styles.attachmentImage}
                            accessibilityLabel={att.caption || att.original_name}
                          />
                        ) : (
                          <ListRow
                            title={att.original_name}
                            subtitle={formatFileSize(att.size_bytes)}
                            trailing={
                              downloadingId === att.id ? (
                                <Badge label={t('write.export.exporting')} tone="info" />
                              ) : undefined
                            }
                            onPress={() => void handleDownloadAttachment(att)}
                            style={styles.attachmentRow}
                            testID={`inspection-attachment-download-${att.id}`}
                          />
                        )}
                        {att.caption ? (
                          <Text style={styles.attachmentCaption}>{att.caption}</Text>
                        ) : null}
                        {canDelete && inspectionTracking ? (
                          <Button
                            label={t('common.delete')}
                            variant="ghost"
                            disabled={!writesEnabled || deleteAttachment.isPending}
                            onPress={() => handleDeleteAttachment(att.id)}
                            testID={`inspection-attachment-delete-${att.id}`}
                          />
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              ) : (
                <Card>
                  <Text style={styles.muted}>{t('inspections.noFiles')}</Text>
                </Card>
              )}

              {canWrite && inspectionTracking ? (
                <PhotoPickerSection
                  endpoint={`/inspections/${inspection.id}/attachments`}
                  allowPdf
                  title={t('inspections.addFileTitle')}
                  testIdPrefix="inspection-attachment"
                  onUploaded={() => void inspectionQuery.refetch()}
                />
              ) : null}
            </View>
          ) : null}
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
  },
  noticeCard: {
    backgroundColor: colors.infoSurface,
    borderColor: colors.info,
  },
  noticeText: {
    ...typography.caption,
    color: colors.text,
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  heroCard: {
    gap: spacing.md,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    color: colors.text,
    flex: 1,
  },
  metaList: {
    gap: spacing.xs,
  },
  metaText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  heroActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  list: {
    gap: spacing.md,
  },
  defectCard: {
    gap: spacing.sm,
  },
  defectDescription: {
    ...typography.body,
    color: colors.text,
  },
  linkedRepairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: touchTarget.min,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  linkedRepairTitle: {
    ...typography.bodyStrong,
    color: colors.accent,
    flex: 1,
  },
  attachmentCard: {
    gap: spacing.sm,
  },
  attachmentImage: {
    width: '100%',
    height: 220,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
  },
  attachmentRow: {
    paddingHorizontal: 0,
  },
  attachmentCaption: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
