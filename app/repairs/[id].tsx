import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useRepair, useVehicle } from '@/features/read/hooks';
import {
  partStatusLabel,
  partStatusTone,
  repairStatusLabel,
  repairStatusTone,
} from '@/features/read/labels';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import {
  todayIsoDate,
  useCreateRepairPart,
  useSetRepairStatus,
  useUpdateRepair,
  useUpdateRepairPart,
} from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { distanceField, parseMoneyToCents, readDistance } from '@/lib/format';
import {
  prefsFromUser,
  useFormatter,
  vehicleDistanceUnit,
  vehicleTitle,
} from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  Card,
  colors,
  ErrorState,
  Field,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  spacing,
  touchTarget,
  typography,
  useMarkdownHint,
} from '@/theme';

const REPAIR_STATUSES = ['planned', 'in_progress', 'waiting_on_parts', 'completed'] as const;
const PART_STATUS_ORDER = ['needed', 'ordered', 'in_stock', 'installed'] as const;

function nextPartStatus(current: string): string {
  const idx = PART_STATUS_ORDER.indexOf(current as (typeof PART_STATUS_ORDER)[number]);
  if (idx < 0 || idx >= PART_STATUS_ORDER.length - 1) return PART_STATUS_ORDER[0];
  return PART_STATUS_ORDER[idx + 1] ?? PART_STATUS_ORDER[0];
}

export default function RepairDetailScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ id: string }>();
  const repairId = Number(params.id);

  const repairQuery = useRepair(repairId);
  const rep = repairQuery.data;
  const vehicleQuery = useVehicle(rep?.vehicle_id ?? Number.NaN);
  const showAttachments = canSeeArea(user, 'attachments.view');
  const canWrite = hasUserPermission(user, 'repairs.write', vehicleQuery.data);

  const setStatusMutation = useSetRepairStatus(repairId);
  const updateRepairMutation = useUpdateRepair(repairId);
  const updatePartMutation = useUpdateRepairPart(repairId);
  const createPartMutation = useCreateRepairPart(repairId);

  const [actionError, setActionError] = useState<string | null>(null);
  const [editingProcedure, setEditingProcedure] = useState(false);
  const [procedureDraft, setProcedureDraft] = useState('');
  const [completing, setCompleting] = useState(false);
  const [completedOn, setCompletedOn] = useState(todayIsoDate());
  const [completionOdoText, setCompletionOdoText] = useState<string | null>(null);

  const [showAddPart, setShowAddPart] = useState(false);
  const [partName, setPartName] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partOem, setPartOem] = useState('');
  const [partCost, setPartCost] = useState('');

  if (repairQuery.isPending && !rep) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('repairs.title') }} />
        <LoadingState />
      </View>
    );
  }

  const v = vehicleQuery.data;
  const prefs = prefsFromUser(user);
  const unit = vehicleDistanceUnit(v);
  const initialOdo = distanceField(v?.current_odometer_km ?? 0, unit, prefs.numberFormat);
  const effectiveOdoText = completionOdoText ?? initialOdo.text;

  const handleStatusSelect = async (nextStatus: string) => {
    if (!rep || nextStatus === rep.status || isOffline) return;
    setActionError(null);
    if (nextStatus === 'completed') {
      setCompleting(true);
      return;
    }
    setCompleting(false);
    try {
      await setStatusMutation.mutateAsync({ status: nextStatus });
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleConfirmComplete = async () => {
    setActionError(null);
    const completionKm = v?.has_odometer
      ? readDistance(effectiveOdoText, initialOdo, unit, prefs.numberFormat)
      : undefined;
    try {
      await setStatusMutation.mutateAsync({
        status: 'completed',
        completed_on: completedOn.trim() || todayIsoDate(),
        completion_odometer_km: completionKm,
      });
      setCompleting(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleCyclePart = async (partId: number, currentStatus: string) => {
    if (!canWrite || isOffline) return;
    setActionError(null);
    try {
      await updatePartMutation.mutateAsync({
        partId,
        body: { status: nextPartStatus(currentStatus) },
      });
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleAddPart = async () => {
    if (!partName.trim()) return;
    setActionError(null);
    const qty = Math.max(1, Number.parseInt(partQty, 10) || 1);
    const unitCostCents = partCost.trim()
      ? parseMoneyToCents(partCost, prefs.numberFormat)
      : null;
    try {
      await createPartMutation.mutateAsync({
        name: partName.trim(),
        quantity: qty,
        oem_part_number: partOem.trim(),
        unit_cost_cents: unitCostCents,
        cost_type: 'parts',
        status: 'needed',
      });
      setPartName('');
      setPartQty('1');
      setPartOem('');
      setPartCost('');
      setShowAddPart(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleSaveProcedure = async () => {
    if (!rep || isOffline) return;
    setActionError(null);
    try {
      await updateRepairMutation.mutateAsync({
        procedure_notes: procedureDraft,
      });
      setEditingProcedure(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={repairQuery.isRefetching}
          onRefresh={() => void repairQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: rep?.title ?? t('repairs.title') }} />
      <OfflineBanner onRetry={() => void repairQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {repairQuery.isError && !rep ? (
        <ErrorState error={repairQuery.error} onRetry={() => void repairQuery.refetch()} />
      ) : null}

      {rep ? (
        <>
          <Card style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.title}>{rep.title}</Text>
              <Badge
                label={repairStatusLabel(rep.status, t)}
                tone={repairStatusTone(rep.status)}
              />
            </View>
            {v ? <Text style={styles.subtitle}>{vehicleTitle(v)}</Text> : null}
            <View style={styles.metaRow}>
              {rep.parts_total_cents > 0 ? (
                <Text style={styles.metaText}>
                  {t('repairs.partsTotal')}: {fmt.money(rep.parts_total_cents)}
                </Text>
              ) : null}
              {rep.total_minutes > 0 ? (
                <Text style={styles.metaText}>
                  {t('repairs.timeLogged')}: {fmt.duration(rep.total_minutes)}
                </Text>
              ) : null}
            </View>
            {rep.fault_codes.length > 0 ? (
              <View style={styles.tagRow}>
                {rep.fault_codes.map((code) => (
                  <Badge key={code} label={code} tone="danger" />
                ))}
              </View>
            ) : null}
            {rep.tags.length > 0 ? (
              <View style={styles.tagRow}>
                {rep.tags.map((tag) => (
                  <Badge key={tag} label={tag} tone="neutral" />
                ))}
              </View>
            ) : null}
          </Card>

          {canWrite ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('write.repair.statusSection')}</Text>
              <View style={styles.chipRow}>
                {REPAIR_STATUSES.map((st) => {
                  const selected = rep.status === st;
                  return (
                    <Pressable
                      key={st}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: isOffline }}
                      disabled={isOffline || setStatusMutation.isPending}
                      onPress={() => void handleStatusSelect(st)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {repairStatusLabel(st, t)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {completing ? (
                <Card style={styles.formCard}>
                  <Text style={styles.formTitle}>{t('write.repair.completeTitle')}</Text>
                  <Field
                    label={t('write.repair.completedOnLabel')}
                    value={completedOn}
                    onChangeText={setCompletedOn}
                    autoCapitalize="none"
                  />
                  {v?.has_odometer ? (
                    <Field
                      label={t('write.repair.completionOdometerLabel', {
                        unit: t(`units.${unit}`),
                      })}
                      value={effectiveOdoText}
                      onChangeText={setCompletionOdoText}
                      keyboardType="number-pad"
                    />
                  ) : null}
                  <View style={styles.formActions}>
                    <Button
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={() => setCompleting(false)}
                      style={styles.flexBtn}
                    />
                    <Button
                      label={t('write.repair.confirmComplete')}
                      loading={setStatusMutation.isPending}
                      disabled={isOffline}
                      onPress={() => void handleConfirmComplete()}
                      style={styles.flexBtn}
                    />
                  </View>
                </Card>
              ) : null}
            </View>
          ) : null}

          {rep.symptom || rep.root_cause || rep.special_tools ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.detailsSection')}</Text>
              <Card style={styles.detailsCard}>
                {rep.symptom ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.symptom')}</Text>
                    <RichText text={rep.symptom} style={styles.body} />
                  </View>
                ) : null}
                {rep.root_cause ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.rootCause')}</Text>
                    <RichText text={rep.root_cause} style={styles.body} />
                  </View>
                ) : null}
                {rep.special_tools ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.detailLabel}>{t('repairs.specialTools')}</Text>
                    <Text style={styles.body}>{rep.special_tools}</Text>
                  </View>
                ) : null}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>{t('repairs.procedureNotes')}</Text>
              {canWrite && !editingProcedure ? (
                <Button
                  label={t('common.edit')}
                  variant="ghost"
                  disabled={isOffline}
                  onPress={() => {
                    setProcedureDraft(rep.procedure_notes ?? '');
                    setEditingProcedure(true);
                  }}
                  testID="repair-edit-procedure-button"
                />
              ) : null}
            </View>
            {editingProcedure ? (
              <Card style={styles.formCard}>
                <Field
                  label={t('repairs.procedureNotes')}
                  value={procedureDraft}
                  onChangeText={setProcedureDraft}
                  hint={markdownHint}
                  multiline
                  numberOfLines={6}
                  style={styles.multilineInput}
                  editable={!isOffline && !updateRepairMutation.isPending}
                  testID="repair-procedure-input"
                />
                <View style={styles.formActions}>
                  <Button
                    label={t('common.cancel')}
                    variant="secondary"
                    onPress={() => setEditingProcedure(false)}
                    style={styles.flexBtn}
                  />
                  <Button
                    label={t('common.save')}
                    loading={updateRepairMutation.isPending}
                    disabled={isOffline}
                    onPress={() => void handleSaveProcedure()}
                    style={styles.flexBtn}
                    testID="repair-save-procedure-button"
                  />
                </View>
              </Card>
            ) : (
              <Card>
                {rep.procedure_notes ? (
                  <RichText text={rep.procedure_notes} style={styles.body} />
                ) : (
                  <Text style={styles.subtitle}>{t('common.none')}</Text>
                )}
              </Card>
            )}
          </View>

          {rep.torque_specs.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.torqueSpecsSection')}</Text>
              <Card style={styles.listCard}>
                {rep.torque_specs.map((ts, idx) => (
                  <ListRow
                    key={`${ts.label}-${idx}`}
                    title={ts.label}
                    subtitle={ts.note || undefined}
                    trailing={<Badge label={fmt.torque(ts.value_nm)} tone="info" />}
                  />
                ))}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('repairs.partsSection')}</Text>
            {canWrite && rep.parts.length > 0 ? (
              <Text style={styles.metaText}>{t('write.repair.tapPartHint')}</Text>
            ) : null}
            {rep.parts.length === 0 ? (
              <Card>
                <Text style={styles.subtitle}>{t('repairs.noParts')}</Text>
              </Card>
            ) : (
              <Card style={styles.listCard}>
                {rep.parts.map((part) => {
                  const sub = [
                    part.quantity > 1 ? `×${part.quantity}` : null,
                    part.oem_part_number || null,
                    part.aftermarket_brand || null,
                    part.line_total_cents > 0 ? fmt.money(part.line_total_cents) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <ListRow
                      key={part.id}
                      title={part.name}
                      subtitle={sub || undefined}
                      trailing={
                        <Badge
                          label={partStatusLabel(part.status, t)}
                          tone={partStatusTone(part.status)}
                        />
                      }
                      onPress={
                        canWrite && !isOffline
                          ? () => void handleCyclePart(part.id, part.status)
                          : undefined
                      }
                    />
                  );
                })}
              </Card>
            )}

            {canWrite ? (
              showAddPart ? (
                <Card style={styles.formCard}>
                  <Text style={styles.formTitle}>{t('write.repair.addPartTitle')}</Text>
                  <Field
                    label={t('write.repair.partNameLabel')}
                    value={partName}
                    onChangeText={setPartName}
                    placeholder={t('write.repair.partNamePlaceholder')}
                  />
                  <Field
                    label={t('write.repair.partQtyLabel')}
                    value={partQty}
                    onChangeText={setPartQty}
                    keyboardType="number-pad"
                  />
                  <Field
                    label={t('write.repair.partOemLabel')}
                    value={partOem}
                    onChangeText={setPartOem}
                    autoCapitalize="characters"
                  />
                  <Field
                    label={t('write.repair.partCostLabel', {
                      currency: prefs.currencySymbol ?? prefs.currencyCode,
                    })}
                    value={partCost}
                    onChangeText={setPartCost}
                    keyboardType="decimal-pad"
                  />
                  <View style={styles.formActions}>
                    <Button
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={() => setShowAddPart(false)}
                      style={styles.flexBtn}
                    />
                    <Button
                      label={t('write.repair.addPartButton')}
                      loading={createPartMutation.isPending}
                      disabled={isOffline}
                      onPress={() => void handleAddPart()}
                      style={styles.flexBtn}
                    />
                  </View>
                </Card>
              ) : (
                <Button
                  label={t('write.repair.addPartButton')}
                  variant="secondary"
                  disabled={isOffline}
                  onPress={() => setShowAddPart(true)}
                />
              )
            ) : null}
          </View>

          {rep.work_log.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.workLogSection')}</Text>
              <View style={styles.workLogList}>
                {rep.work_log.map((entry) => (
                  <Card key={entry.id} style={styles.workLogCard}>
                    <View style={styles.workLogHeader}>
                      <Text style={styles.workLogDate}>{fmt.date(entry.logged_on)}</Text>
                      {entry.duration_minutes ? (
                        <Badge label={fmt.duration(entry.duration_minutes)} tone="neutral" />
                      ) : null}
                    </View>
                    {entry.note ? <RichText text={entry.note} style={styles.body} /> : null}
                  </Card>
                ))}
              </View>
            </View>
          ) : null}

          {showAttachments && rep.attachments.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('repairs.attachmentsSection')}</Text>
              <View style={styles.photoRow}>
                {rep.attachments
                  .filter((a) => a.mime_type.startsWith('image/'))
                  .map((att) => (
                    <AuthenticatedImage
                      key={att.id}
                      path={att.url}
                      style={styles.photo}
                      accessibilityLabel={att.caption || att.original_name}
                    />
                  ))}
              </View>
            </View>
          ) : null}

          {canWrite ? (
            <PhotoPickerSection
              endpoint={`/repairs/${rep.id}/attachments`}
              onUploaded={() => void repairQuery.refetch()}
            />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
  heroCard: {
    gap: spacing.sm,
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
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  multilineInput: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.accentText,
    fontWeight: '600',
  },
  formCard: {
    gap: spacing.md,
  },
  formTitle: {
    ...typography.heading,
    color: colors.text,
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  detailsCard: {
    gap: spacing.md,
  },
  detailBlock: {
    gap: 2,
  },
  detailLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photo: {
    width: 108,
    height: 108,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  workLogList: {
    gap: spacing.sm,
  },
  workLogCard: {
    gap: spacing.xs,
  },
  workLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  workLogDate: {
    ...typography.bodyStrong,
    color: colors.text,
  },
});
