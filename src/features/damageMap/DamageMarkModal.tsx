import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { areaLabel } from '@/features/condition/helpers';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  colors,
  Field,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
  useSafeInsets,
} from '@/theme';

import {
  type Attachment,
  type ConditionFindingRef,
  type DamageMark,
  MARK_KINDS,
  type MarkKind,
  markKindLabel,
  type OutlineView,
  viewLabel,
} from './helpers';
import { useDamageMark } from './hooks';
import {
  useCreateDamageMark,
  useDeleteDamageMark,
  useDeleteDamageMarkAttachment,
  useReplaceDamageMark,
} from './mutations';
import { MarkSymbol } from './VehicleOutline';

export interface NewMarkDraft {
  view: OutlineView;
  x: number;
  y: number;
  kind: MarkKind;
  note: string;
  findingId: number | null;
}

export interface DamageMarkModalProps {
  visible: boolean;
  vehicleId: number;
  mark: DamageMark | null;
  draft: NewMarkDraft | null;
  findings: readonly ConditionFindingRef[];
  canWrite: boolean;
  canDelete: boolean;
  canViewAttachments: boolean;
  onClose: () => void;
  onCreated: (created: DamageMark) => void;
  onStartMove: (mark: DamageMark) => void;
  onPhotosChanged: () => void;
}

export function DamageMarkModal(props: DamageMarkModalProps) {
  const { visible, mark, draft, onClose } = props;
  const bodyKey = mark
    ? `mark-${mark.id}`
    : draft
      ? `draft-${draft.view}-${draft.x}-${draft.y}-${draft.findingId ?? ''}`
      : 'closed';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {visible ? <DamageMarkModalBody key={bodyKey} {...props} /> : null}
    </Modal>
  );
}

function DamageMarkModalBody({
  vehicleId,
  mark,
  draft,
  findings,
  canWrite,
  canDelete,
  canViewAttachments,
  onClose,
  onCreated,
  onStartMove,
  onPhotosChanged,
}: DamageMarkModalProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const fmt = useFormatter();
  const { isOffline } = useOffline();
  const insets = useSafeInsets();

  const detailQuery = useDamageMark(mark ? mark.id : null);
  const activeMark = detailQuery.data ?? mark;

  const createMutation = useCreateDamageMark(vehicleId);
  const replaceMutation = useReplaceDamageMark(vehicleId);
  const deleteMutation = useDeleteDamageMark(vehicleId);
  const deleteAttachmentMutation = useDeleteDamageMarkAttachment(
    vehicleId,
    activeMark?.id ?? 0,
  );

  const [kind, setKind] = useState<string>(mark?.kind ?? draft?.kind ?? 'damage');
  const [note, setNote] = useState(mark?.note ?? draft?.note ?? '');
  const [fixed, setFixed] = useState(mark?.fixed ?? false);
  const [findingId, setFindingId] = useState<number | null>(
    mark ? mark.finding_id : (draft?.findingId ?? null),
  );
  const [showFindingPicker, setShowFindingPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = activeMark !== null;
  const currentView = activeMark?.view ?? draft?.view ?? 'top';
  const busy =
    createMutation.isPending ||
    replaceMutation.isPending ||
    deleteMutation.isPending ||
    deleteAttachmentMutation.isPending;

  const selectedFinding =
    findings.find((f) => f.id === findingId) ??
    (activeMark?.finding && activeMark.finding.id === findingId
      ? activeMark.finding
      : null);

  const handleSave = async () => {
    if (!canWrite || isOffline) return;
    setError(null);
    try {
      if (isEditing && activeMark) {
        await replaceMutation.mutateAsync({
          markId: activeMark.id,
          body: {
            view: activeMark.view,
            x: activeMark.x,
            y: activeMark.y,
            kind,
            note: note.trim(),
            fixed,
            finding_id: findingId,
          },
        });
        onClose();
      } else if (draft) {
        const created = await createMutation.mutateAsync({
          view: draft.view,
          x: draft.x,
          y: draft.y,
          kind,
          note: note.trim(),
          fixed,
          finding_id: findingId,
        });
        onCreated(created);
      }
    } catch (err) {
      setError(translateError(err));
    }
  };

  const confirmDelete = () => {
    if (!activeMark || !canDelete || isOffline) return;
    Alert.alert(t('damageMap.deleteTitle'), t('damageMap.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setError(null);
          void deleteMutation
            .mutateAsync(activeMark.id)
            .then(() => {
              onClose();
            })
            .catch((err) => {
              setError(translateError(err));
            });
        },
      },
    ]);
  };

  const confirmDeletePhoto = (att: Attachment) => {
    if (!canDelete || isOffline) return;
    Alert.alert(t('condition.deletePhotoTitle'), t('condition.deletePhotoBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setError(null);
          void deleteAttachmentMutation.mutateAsync(att.id).catch((err) => {
            setError(translateError(err));
          });
        },
      },
    ]);
  };

  const formatFindingLabel = (f: ConditionFindingRef) =>
    t('damageMap.findingOption', {
      date: fmt.date(f.report_date),
      report: f.report_title.trim() || t('damageMap.reportFallback'),
      area: areaLabel(f.area, t),
      description: f.description,
    });

  const navigateToReport = (reportId: number) => {
    onClose();
    router.push({
      pathname: '/condition-reports/[id]',
      params: { id: String(reportId) },
    });
  };

  const navigateToRepair = (repairId: number) => {
    onClose();
    router.push({
      pathname: '/repairs/[id]',
      params: { id: String(repairId) },
    });
  };

  return (
    <View
      style={[styles.container, insets.top > 0 ? { paddingTop: insets.top } : null]}
      testID="damage-mark-modal"
    >
        <View style={styles.header}>
          <View style={styles.headerTitleBlock}>
            <Text style={styles.headerTitle}>
              {isEditing ? t('damageMap.edit') : t('damageMap.add')}
            </Text>
            <Text style={styles.headerSubtitle}>
              {viewLabel(currentView, t)}
              {activeMark
                ? ` · ${t('damageMap.added', { date: fmt.date(activeMark.created_at) })}`
                : ''}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={onClose}
            style={styles.closeBtn}
            testID="damage-mark-modal-close"
          >
            <Text style={styles.closeBtnText}>{t('common.close')}</Text>
          </Pressable>
        </View>

        <ScreenScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <View style={styles.errorBanner} testID="damage-mark-modal-error">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('damageMap.kind')}</Text>
            <View style={styles.kindRow}>
              {MARK_KINDS.map((k) => {
                const selected = kind === k;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    disabled={!canWrite || busy}
                    onPress={() => setKind(k)}
                    style={[
                      styles.kindChip,
                      selected && styles.kindChipSelected,
                      !canWrite && styles.disabledChip,
                    ]}
                    testID={`damage-mark-kind-${k}`}
                  >
                    <MarkSymbol kind={k} size={18} />
                    <Text
                      style={[
                        styles.kindChipText,
                        selected && styles.kindChipTextSelected,
                      ]}
                    >
                      {markKindLabel(k, t)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Field
            label={t('damageMap.note')}
            value={note}
            onChangeText={setNote}
            placeholder={t('damageMap.notePlaceholder')}
            multiline
            maxLength={2000}
            editable={canWrite && !busy}
            testID="damage-mark-note-input"
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{t('damageMap.markFixed')}</Text>
            <Switch
              value={fixed}
              onValueChange={setFixed}
              disabled={!canWrite || busy}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.text}
              testID="damage-mark-fixed-switch"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('damageMap.finding')}</Text>
            {canWrite ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => setShowFindingPicker((prev) => !prev)}
                  style={styles.pickerTrigger}
                  testID="damage-mark-finding-trigger"
                >
                  <Text style={styles.pickerTriggerText} numberOfLines={2}>
                    {selectedFinding
                      ? formatFindingLabel(selectedFinding)
                      : t('damageMap.noFinding')}
                  </Text>
                </Pressable>
                {showFindingPicker ? (
                  <View style={styles.pickerList} testID="damage-mark-finding-list">
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setFindingId(null);
                        setShowFindingPicker(false);
                      }}
                      style={[
                        styles.pickerOption,
                        findingId === null && styles.pickerOptionSelected,
                      ]}
                      testID="damage-mark-finding-option-none"
                    >
                      <Text style={styles.pickerOptionText}>
                        {t('damageMap.noFinding')}
                      </Text>
                    </Pressable>
                    {findings.map((f) => (
                      <Pressable
                        key={f.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setFindingId(f.id);
                          setShowFindingPicker(false);
                        }}
                        style={[
                          styles.pickerOption,
                          findingId === f.id && styles.pickerOptionSelected,
                        ]}
                        testID={`damage-mark-finding-option-${f.id}`}
                      >
                        <Text style={styles.pickerOptionText} numberOfLines={3}>
                          {formatFindingLabel(f)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </>
            ) : !selectedFinding ? (
              <Text style={styles.muted}>{t('damageMap.noFinding')}</Text>
            ) : null}

            {selectedFinding ? (
              <View style={styles.findingCard} testID="damage-mark-linked-finding">
                <View style={styles.findingCardHeader}>
                  <Text style={styles.findingCardMeta}>
                    {t('damageMap.findingRef', {
                      date: fmt.date(selectedFinding.report_date),
                      area: areaLabel(selectedFinding.area, t),
                    })}
                  </Text>
                  <Badge
                    label={
                      selectedFinding.fixed
                        ? t('damageMap.fixed')
                        : t('damageMap.open')
                    }
                    tone={selectedFinding.fixed ? 'success' : 'warning'}
                  />
                </View>
                <Text style={styles.findingCardDesc}>{selectedFinding.description}</Text>
                <View style={styles.findingCardLinks}>
                  <Button
                    label={t('damageMap.openReport')}
                    variant="secondary"
                    onPress={() => navigateToReport(selectedFinding.report_id)}
                    style={styles.linkBtn}
                    testID="damage-mark-open-report"
                  />
                  {selectedFinding.repair_log_id !== null ? (
                    <Button
                      label={t('damageMap.openRepair')}
                      variant="secondary"
                      onPress={() => navigateToRepair(selectedFinding.repair_log_id!)}
                      style={styles.linkBtn}
                      testID="damage-mark-open-repair"
                    />
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {isEditing && activeMark && canViewAttachments ? (
            <View style={styles.section} testID="damage-mark-photos-section">
              <Text style={styles.sectionLabel}>{t('write.photos.title')}</Text>
              {activeMark.attachments.length === 0 ? (
                <Text style={styles.muted}>{t('condition.noPhotos')}</Text>
              ) : (
                <View style={styles.photoGrid}>
                  {activeMark.attachments.map((att) => (
                    <View key={att.id} style={styles.photoCard}>
                      <AuthenticatedImage
                        path={att.url}
                        style={styles.photoThumb}
                        accessibilityLabel={att.caption || att.original_name}
                      />
                      {att.caption ? (
                        <Text style={styles.photoCaption} numberOfLines={2}>
                          {att.caption}
                        </Text>
                      ) : null}
                      {canDelete ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={isOffline || busy}
                          onPress={() => confirmDeletePhoto(att)}
                          style={styles.photoDeleteBtn}
                          testID={`damage-mark-photo-delete-${att.id}`}
                        >
                          <Text style={styles.photoDeleteText}>
                            {t('condition.deletePhoto')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
              {canWrite ? (
                <PhotoPickerSection
                  endpoint={`/damage-marks/${activeMark.id}/attachments`}
                  allowPdf={false}
                  title={t('write.photos.title')}
                  testIdPrefix={`damage-mark-photo-${activeMark.id}`}
                  onUploaded={() => {
                    void detailQuery.refetch();
                    onPhotosChanged();
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {canWrite || (isEditing && canDelete) ? (
            <View style={styles.actions}>
              {canWrite ? (
                <Button
                  label={t('common.save')}
                  disabled={isOffline || busy}
                  loading={createMutation.isPending || replaceMutation.isPending}
                  onPress={() => void handleSave()}
                  testID="damage-mark-save-button"
                />
              ) : null}
              {isEditing && activeMark && canWrite ? (
                <Button
                  label={t('damageMap.move')}
                  variant="secondary"
                  disabled={isOffline || busy}
                  onPress={() => onStartMove(activeMark)}
                  testID="damage-mark-move-button"
                />
              ) : null}
              {isEditing && activeMark && canDelete ? (
                <Button
                  label={t('damageMap.delete')}
                  variant="danger"
                  disabled={isOffline || busy}
                  loading={deleteMutation.isPending}
                  onPress={confirmDelete}
                  testID="damage-mark-delete-button"
                />
              ) : null}
            </View>
          ) : null}
      </ScreenScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  headerTitleBlock: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    ...typography.heading,
    color: colors.text,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  closeBtn: {
    minHeight: touchTarget.min,
    minWidth: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  closeBtnText: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  kindRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  kindChip: {
    flex: 1,
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
  },
  kindChipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  disabledChip: {
    opacity: 0.7,
  },
  kindChipText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  kindChipTextSelected: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  switchRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  switchLabel: {
    ...typography.body,
    color: colors.text,
  },
  pickerTrigger: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pickerTriggerText: {
    ...typography.body,
    color: colors.text,
  },
  pickerList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  pickerOption: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pickerOptionSelected: {
    backgroundColor: colors.surfaceElevated,
  },
  pickerOptionText: {
    ...typography.body,
    color: colors.text,
  },
  findingCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.sm,
  },
  findingCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  findingCardMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  findingCardDesc: {
    ...typography.body,
    color: colors.text,
  },
  findingCardLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  linkBtn: {
    flex: 1,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  photoCard: {
    width: 140,
    gap: spacing.xs,
  },
  photoThumb: {
    width: 140,
    height: 105,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
  },
  photoCaption: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  photoDeleteBtn: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  photoDeleteText: {
    ...typography.caption,
    color: colors.danger,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
