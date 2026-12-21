import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { repairStatusLabel, repairStatusTone } from '@/features/read/labels';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { translateError } from '@/i18n/translateError';
import {
  AuthenticatedImage,
  Badge,
  Button,
  colors,
  Field,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

import {
  ATTACHMENT_PHASES,
  type Attachment,
  type AttachmentPhase,
  type ConditionFinding,
  splitFindingAttachments,
} from './helpers';
import {
  useCreateRepairFromFinding,
  useDeleteConditionAttachment,
  useDeleteConditionFinding,
  usePatchAttachmentPhase,
  useUpdateConditionFinding,
} from './mutations';

export interface FindingCardProps {
  vehicleId: number;
  reportId: number;
  finding: ConditionFinding;
  canWrite: boolean;
  canDelete: boolean;
  canCreateRepair: boolean;
  canViewAttachments: boolean;
  damageMapSupported?: boolean;
  linkedMarkId?: number | null;
  onChanged: () => void;
}

export function FindingCard({
  vehicleId,
  reportId,
  finding,
  canWrite,
  canDelete,
  canCreateRepair,
  canViewAttachments,
  damageMapSupported = false,
  linkedMarkId = null,
  onChanged,
}: FindingCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useOffline();

  const updateMutation = useUpdateConditionFinding(vehicleId, reportId);
  const deleteMutation = useDeleteConditionFinding(vehicleId, reportId);
  const createRepairMutation = useCreateRepairFromFinding(vehicleId, reportId);
  const patchPhaseMutation = usePatchAttachmentPhase(vehicleId, reportId);
  const deleteAttachmentMutation = useDeleteConditionAttachment(vehicleId, reportId);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(finding.description);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [phaseChoice, setPhaseChoice] = useState<AttachmentPhase | null>(null);

  const uploadPhase: AttachmentPhase = phaseChoice ?? (finding.fixed ? 'after' : 'before');
  const { before, after } = splitFindingAttachments(finding.attachments);

  const busy =
    updateMutation.isPending ||
    deleteMutation.isPending ||
    createRepairMutation.isPending ||
    patchPhaseMutation.isPending ||
    deleteAttachmentMutation.isPending;

  const handleToggleFixed = async () => {
    if (isOffline) return;
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        findingId: finding.id,
        body: { description: finding.description, fixed: !finding.fixed },
      });
      setPhaseChoice(null);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleSaveEdit = async () => {
    if (isOffline) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setEditError(t('condition.findings.descriptionRequired'));
      return;
    }
    setEditError(null);
    try {
      await updateMutation.mutateAsync({
        findingId: finding.id,
        body: { description: trimmed, fixed: finding.fixed },
      });
      setEditing(false);
    } catch (err) {
      setEditError(translateError(err));
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      t('condition.findings.deleteTitle'),
      finding.repair_id !== null
        ? t('condition.findings.deleteBodyRepair')
        : t('condition.findings.deleteBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteMutation.mutateAsync(finding.id).catch((err) => {
              setActionError(translateError(err));
            });
          },
        },
      ],
    );
  };

  const handleCreateRepair = async () => {
    if (isOffline) return;
    setActionError(null);
    try {
      await createRepairMutation.mutateAsync(finding.id);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleSwitchPhase = async (att: Attachment, nextPhase: AttachmentPhase) => {
    if (isOffline) return;
    setActionError(null);
    try {
      await patchPhaseMutation.mutateAsync({ attachmentId: att.id, phase: nextPhase });
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const confirmDeletePhoto = (att: Attachment) => {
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

  const renderPhotoGroup = (phase: AttachmentPhase, items: Attachment[]) => {
    const opposite: AttachmentPhase = phase === 'before' ? 'after' : 'before';
    return (
      <View key={phase} style={styles.phaseGroup}>
        <Text style={styles.phaseTitle}>{t(`condition.phases.${phase}`)}</Text>
        {items.length === 0 ? (
          <Text style={styles.muted}>{t('condition.noPhotos')}</Text>
        ) : (
          <View style={styles.photoList}>
            {items.map((att) => (
              <View key={att.id} style={styles.photoItem}>
                <AuthenticatedImage
                  path={att.url}
                  style={styles.photoThumb}
                  accessibilityLabel={att.caption || att.original_name}
                />
                <View style={styles.photoActions}>
                  {canWrite ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={isOffline || busy}
                      onPress={() => void handleSwitchPhase(att, opposite)}
                      style={styles.photoActionBtn}
                      testID={`finding-photo-phase-${att.id}`}
                    >
                      <Text style={styles.photoActionText}>
                        {opposite === 'after'
                          ? t('condition.findings.switchToAfter')
                          : t('condition.findings.switchToBefore')}
                      </Text>
                    </Pressable>
                  ) : null}
                  {canDelete ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={isOffline || busy}
                      onPress={() => confirmDeletePhoto(att)}
                      style={styles.photoActionBtn}
                      testID={`finding-photo-delete-${att.id}`}
                    >
                      <Text style={styles.photoDeleteText}>{t('condition.deletePhoto')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container} testID={`finding-card-${finding.id}`}>
      {editing ? (
        <View style={styles.editBlock}>
          <Field
            label={t('condition.findings.description')}
            value={draft}
            onChangeText={setDraft}
            placeholder={t('condition.findings.descriptionPlaceholder')}
            multiline
            error={editError ?? undefined}
            testID={`finding-edit-input-${finding.id}`}
          />
          <View style={styles.actionRow}>
            <Button
              label={t('common.save')}
              disabled={isOffline || updateMutation.isPending}
              loading={updateMutation.isPending}
              onPress={() => void handleSaveEdit()}
              style={styles.actionBtn}
              testID={`finding-edit-save-${finding.id}`}
            />
            <Button
              label={t('common.cancel')}
              variant="secondary"
              disabled={updateMutation.isPending}
              onPress={() => {
                setEditing(false);
                setDraft(finding.description);
                setEditError(null);
              }}
              style={styles.actionBtn}
            />
          </View>
        </View>
      ) : (
        <>
          <Text style={[styles.description, finding.fixed && styles.descriptionFixed]}>
            {finding.description}
          </Text>
          <View style={styles.badgeRow}>
            <Badge
              label={
                finding.fixed ? t('condition.findings.fixed') : t('condition.findings.open')
              }
              tone={finding.fixed ? 'success' : 'warning'}
            />
            {finding.repair ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/repairs/[id]',
                    params: { id: String(finding.repair!.id) },
                  })
                }
                style={styles.repairLink}
                testID={`finding-repair-link-${finding.id}`}
              >
                <Text style={styles.repairLinkText} numberOfLines={1}>
                  {finding.repair.title}
                </Text>
                <Badge
                  label={repairStatusLabel(finding.repair.status, t)}
                  tone={repairStatusTone(finding.repair.status)}
                />
              </Pressable>
            ) : null}
          </View>

          {damageMapSupported && (linkedMarkId !== null || canWrite) ? (
            <Button
              label={linkedMarkId !== null ? t('damageMap.onMap') : t('damageMap.markOnMap')}
              variant="secondary"
              disabled={linkedMarkId === null && isOffline}
              onPress={() =>
                router.push({
                  pathname: '/vehicles/[id]/damage-map',
                  params:
                    linkedMarkId !== null
                      ? { id: String(vehicleId), mark: String(linkedMarkId) }
                      : { id: String(vehicleId), finding: String(finding.id) },
                })
              }
              testID={`finding-damage-map-${finding.id}`}
            />
          ) : null}

          {canWrite || canDelete ? (
            <View style={styles.actionRow}>
              {canWrite ? (
                <Button
                  label={
                    finding.fixed
                      ? t('condition.findings.reopen')
                      : t('condition.findings.markFixed')
                  }
                  variant="secondary"
                  disabled={isOffline || busy}
                  onPress={() => void handleToggleFixed()}
                  style={styles.actionBtn}
                  testID={`finding-toggle-fixed-${finding.id}`}
                />
              ) : null}
              {canWrite ? (
                <Button
                  label={t('common.edit')}
                  variant="secondary"
                  disabled={isOffline || busy}
                  onPress={() => {
                    setDraft(finding.description);
                    setEditError(null);
                    setEditing(true);
                  }}
                  style={styles.actionBtn}
                  testID={`finding-edit-btn-${finding.id}`}
                />
              ) : null}
              {canDelete ? (
                <Button
                  label={t('common.delete')}
                  variant="danger"
                  disabled={isOffline || busy}
                  onPress={confirmDelete}
                  style={styles.actionBtn}
                  testID={`finding-delete-btn-${finding.id}`}
                />
              ) : null}
            </View>
          ) : null}
        </>
      )}

      {finding.repair_id === null && canWrite && canCreateRepair ? (
        <Button
          label={
            createRepairMutation.isPending
              ? t('condition.findings.creatingRepair')
              : t('condition.findings.createRepair')
          }
          variant="secondary"
          disabled={isOffline || busy}
          loading={createRepairMutation.isPending}
          onPress={() => void handleCreateRepair()}
          testID={`finding-create-repair-${finding.id}`}
        />
      ) : null}

      {actionError ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {actionError}
        </Text>
      ) : null}

      {canViewAttachments ? (
        <View style={styles.photosBlock}>
          {renderPhotoGroup('before', before)}
          {renderPhotoGroup('after', after)}
          {canWrite ? (
            <View style={styles.uploadBlock}>
              <Text style={styles.phaseSelectorLabel}>{t('condition.findings.photoPhase')}</Text>
              <View style={styles.phaseSelectorRow}>
                {ATTACHMENT_PHASES.map((phase) => {
                  const selected = uploadPhase === phase;
                  return (
                    <Pressable
                      key={phase}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setPhaseChoice(phase)}
                      style={[styles.phaseChip, selected && styles.phaseChipActive]}
                      testID={`finding-upload-phase-${finding.id}-${phase}`}
                    >
                      <Text
                        style={[styles.phaseChipText, selected && styles.phaseChipTextActive]}
                      >
                        {t(`condition.phases.${phase}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <PhotoPickerSection
                endpoint={`/condition-findings/${finding.id}/attachments`}
                phase={uploadPhase}
                testIdPrefix={`finding-photo-${finding.id}`}
                onUploaded={onChanged}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  editBlock: {
    gap: spacing.sm,
  },
  description: {
    ...typography.body,
    color: colors.text,
  },
  descriptionFixed: {
    color: colors.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  repairLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget.min,
    paddingVertical: spacing.xs,
    maxWidth: '100%',
  },
  repairLinkText: {
    ...typography.caption,
    color: colors.accent,
    flexShrink: 1,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: 100,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  photosBlock: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  phaseGroup: {
    gap: spacing.xs,
  },
  phaseTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  muted: {
    ...typography.caption,
    color: colors.textMuted,
  },
  photoList: {
    gap: spacing.sm,
  },
  photoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  photoThumb: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  photoActions: {
    flex: 1,
    gap: spacing.xs,
  },
  photoActionBtn: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoActionText: {
    ...typography.caption,
    color: colors.text,
  },
  photoDeleteText: {
    ...typography.caption,
    color: colors.danger,
  },
  uploadBlock: {
    gap: spacing.sm,
  },
  phaseSelectorLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  phaseSelectorRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  phaseChip: {
    flex: 1,
    minHeight: touchTarget.min,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  phaseChipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  phaseChipText: {
    ...typography.bodyStrong,
    color: colors.textSecondary,
  },
  phaseChipTextActive: {
    color: colors.accent,
  },
});
