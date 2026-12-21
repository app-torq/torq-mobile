import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { areaLabel, CONDITION_REPORTS_MIN_API_VERSION } from '@/features/condition/helpers';
import { INSPECTIONS_MIN_API_VERSION } from '@/features/inspections/helpers';
import { useRepair, useVehicle } from '@/features/read/hooks';
import {
  partStatusLabel,
  partStatusTone,
  repairStatusLabel,
  repairStatusTone,
} from '@/features/read/labels';
import { parseWorkLogDuration, workLogEntryImages } from '@/features/repairs/workLogHelpers';
import { TOOLS_MIN_API_VERSION } from '@/features/tools/helpers';
import { RepairToolsSection } from '@/features/tools/RepairToolsSection';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import {
  todayIsoDate,
  useCreateRepairPart,
  useCreateRepairWorkLog,
  useDeleteRepairWorkLog,
  useSetRepairStatus,
  useUpdateRepair,
  useUpdateRepairPart,
  useUpdateRepairWorkLog,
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
  ScreenScrollView,
  SelectModal,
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
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ id: string }>();
  const repairId = Number(params.id);

  const repairQuery = useRepair(repairId);
  const rep = repairQuery.data;
  const vehicleQuery = useVehicle(rep?.vehicle_id ?? Number.NaN);
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const showAttachments = canSeeArea(user, 'attachments.view');
  const showNotes = canSeeArea(user, 'notes.view');
  const showTools = apiVersion >= TOOLS_MIN_API_VERSION && canSeeArea(user, 'tools.view');
  const showCondition =
    apiVersion >= CONDITION_REPORTS_MIN_API_VERSION && canSeeArea(user, 'condition_reports.view');
  const showInspections =
    apiVersion >= INSPECTIONS_MIN_API_VERSION && canSeeArea(user, 'inspections.view');
  const canWrite = hasUserPermission(user, 'repairs.write', vehicleQuery.data);
  const canAddWorkLog = apiVersion >= 23 && canWrite && showNotes;
  const canEditWorkLog = apiVersion >= 23 && canWrite;

  const setStatusMutation = useSetRepairStatus(repairId);
  const updateRepairMutation = useUpdateRepair(repairId);
  const updatePartMutation = useUpdateRepairPart(repairId);
  const createPartMutation = useCreateRepairPart(repairId);
  const createWorkLogMutation = useCreateRepairWorkLog(repairId);
  const updateWorkLogMutation = useUpdateRepairWorkLog(repairId);
  const deleteWorkLogMutation = useDeleteRepairWorkLog(repairId);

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

  const [showWorkLogForm, setShowWorkLogForm] = useState(false);
  const [editingWorkLogId, setEditingWorkLogId] = useState<number | null>(null);
  const [workLogDate, setWorkLogDate] = useState(todayIsoDate());
  const [workLogDuration, setWorkLogDuration] = useState('');
  const [workLogNote, setWorkLogNote] = useState('');
  const [workLogError, setWorkLogError] = useState<string | null>(null);
  const [photoWorkLogId, setPhotoWorkLogId] = useState<number>(0);

  const photoWorkLogOptions = useMemo(() => {
    const entries = rep?.work_log ?? [];
    return [
      { value: 0, label: t('write.repair.workLog.linkPhotoNone') },
      ...entries.map((entry) => {
        const snippet = entry.note
          ? entry.note.replace(/\s+/g, ' ').trim().slice(0, 40)
          : '';
        return {
          value: entry.id,
          label: snippet ? `${fmt.date(entry.logged_on)} · ${snippet}` : fmt.date(entry.logged_on),
        };
      }),
    ];
  }, [rep?.work_log, fmt, t]);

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

  const resetWorkLogForm = () => {
    setShowWorkLogForm(false);
    setEditingWorkLogId(null);
    setWorkLogDate(todayIsoDate());
    setWorkLogDuration('');
    setWorkLogNote('');
    setWorkLogError(null);
  };

  const openEditWorkLog = (entry: NonNullable<typeof rep>['work_log'][number]) => {
    setEditingWorkLogId(entry.id);
    setWorkLogDate(entry.logged_on);
    setWorkLogDuration(entry.duration_minutes != null ? String(entry.duration_minutes) : '');
    setWorkLogNote(entry.note ?? '');
    setWorkLogError(null);
    setShowWorkLogForm(true);
  };

  const handleSaveWorkLog = async () => {
    if (isOffline) return;
    setWorkLogError(null);

    const parsedDuration = parseWorkLogDuration(workLogDuration);
    if (parsedDuration === undefined) {
      setWorkLogError(t('write.repair.workLog.invalidDuration'));
      return;
    }

    const trimmedNote = workLogNote.trim();
    if (editingWorkLogId === null && trimmedNote === '') {
      setWorkLogError(t('write.repair.workLog.noteRequired'));
      return;
    }

    try {
      if (editingWorkLogId === null) {
        await createWorkLogMutation.mutateAsync({
          logged_on: workLogDate.trim() || todayIsoDate(),
          note: trimmedNote,
          duration_minutes: parsedDuration,
        });
      } else {
        await updateWorkLogMutation.mutateAsync({
          entryId: editingWorkLogId,
          body: {
            logged_on: workLogDate.trim() || todayIsoDate(),
            duration_minutes: parsedDuration,
            ...(showNotes && trimmedNote !== '' ? { note: trimmedNote } : {}),
          },
        });
      }
      resetWorkLogForm();
    } catch (err) {
      setWorkLogError(translateError(err));
    }
  };

  const confirmDeleteWorkLog = (entryId: number) => {
    Alert.alert(
      t('write.repair.workLog.deleteTitle'),
      t('write.repair.workLog.deleteMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('write.repair.workLog.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteWorkLogMutation.mutateAsync(entryId).catch((err) => {
              setActionError(translateError(err));
            });
          },
        },
      ],
    );
  };

  const workLogBusy =
    createWorkLogMutation.isPending ||
    updateWorkLogMutation.isPending ||
    deleteWorkLogMutation.isPending;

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
    <ScreenScrollView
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
            {rep.origin?.kind === 'condition_finding' &&
            rep.origin.report_date &&
            rep.origin.area ? (
              showCondition && rep.origin.condition_report_id ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/condition-reports/[id]',
                      params: { id: String(rep.origin!.condition_report_id) },
                    })
                  }
                  style={styles.originLink}
                  testID="repair-origin-condition-link"
                >
                  <Badge
                    label={t('repairs.origin.conditionFinding', {
                      date: fmt.date(rep.origin.report_date),
                      area: areaLabel(rep.origin.area, t),
                    })}
                    tone="info"
                  />
                </Pressable>
              ) : (
                <View style={styles.originBadge} testID="repair-origin-condition-badge">
                  <Badge
                    label={t('repairs.origin.conditionFinding', {
                      date: fmt.date(rep.origin.report_date),
                      area: areaLabel(rep.origin.area, t),
                    })}
                    tone="info"
                  />
                </View>
              )
            ) : rep.origin?.kind === 'inspection_defect' &&
              rep.origin.inspection_date &&
              rep.origin.inspection_type_name ? (
              showInspections && rep.origin.inspection_id ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/inspections/[id]',
                      params: { id: String(rep.origin!.inspection_id) },
                    })
                  }
                  style={styles.originLink}
                  testID="repair-origin-inspection-link"
                >
                  <Badge
                    label={t('repairs.origin.inspectionDefect', {
                      type: rep.origin.inspection_type_name,
                      date: fmt.date(rep.origin.inspection_date),
                    })}
                    tone="info"
                  />
                </Pressable>
              ) : (
                <View style={styles.originBadge} testID="repair-origin-inspection-badge">
                  <Badge
                    label={t('repairs.origin.inspectionDefect', {
                      type: rep.origin.inspection_type_name,
                      date: fmt.date(rep.origin.inspection_date),
                    })}
                    tone="info"
                  />
                </View>
              )
            ) : null}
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

          {showTools ? (
            <RepairToolsSection
              repairId={rep.id}
              tools={rep.tools ?? []}
              canEdit={canWrite}
              isOffline={isOffline}
            />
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

          {rep.work_log.length > 0 || canAddWorkLog ? (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>{t('repairs.workLogSection')}</Text>
                {canAddWorkLog && !showWorkLogForm ? (
                  <Button
                    label={t('write.repair.workLog.addButton')}
                    variant="ghost"
                    disabled={isOffline}
                    onPress={() => {
                      resetWorkLogForm();
                      setShowWorkLogForm(true);
                    }}
                    testID="repair-work-log-add-button"
                  />
                ) : null}
              </View>

              {showWorkLogForm ? (
                <Card style={styles.formCard} testID="repair-work-log-form">
                  {workLogError ? (
                    <Text style={styles.errorText} accessibilityRole="alert">
                      {workLogError}
                    </Text>
                  ) : null}
                  <Field
                    label={t('write.repair.workLog.dateLabel')}
                    value={workLogDate}
                    onChangeText={setWorkLogDate}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isOffline && !workLogBusy}
                  />
                  <Field
                    label={t('write.repair.workLog.durationLabel')}
                    value={workLogDuration}
                    onChangeText={setWorkLogDuration}
                    placeholder={t('write.repair.workLog.durationPlaceholder')}
                    keyboardType="number-pad"
                    editable={!isOffline && !workLogBusy}
                  />
                  {showNotes ? (
                    <Field
                      label={t('write.repair.workLog.noteLabel')}
                      value={workLogNote}
                      onChangeText={setWorkLogNote}
                      placeholder={t('write.repair.workLog.notePlaceholder')}
                      hint={markdownHint}
                      multiline
                      numberOfLines={4}
                      style={styles.multilineInput}
                      editable={!isOffline && !workLogBusy}
                      testID="repair-work-log-note-input"
                    />
                  ) : null}
                  <View style={styles.formActions}>
                    <Button
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={resetWorkLogForm}
                      style={styles.flexBtn}
                    />
                    <Button
                      label={t('common.save')}
                      loading={workLogBusy}
                      disabled={isOffline}
                      onPress={() => void handleSaveWorkLog()}
                      style={styles.flexBtn}
                      testID="repair-work-log-save-button"
                    />
                  </View>
                </Card>
              ) : null}

              {rep.work_log.length > 0 ? (
                <View style={styles.workLogList}>
                  {rep.work_log.map((entry) => {
                    const entryPhotos = showAttachments
                      ? workLogEntryImages(rep.attachments, entry.id)
                      : [];
                    return (
                      <Card key={entry.id} style={styles.workLogCard}>
                        <View style={styles.workLogHeader}>
                          <Text style={styles.workLogDate}>{fmt.date(entry.logged_on)}</Text>
                          {entry.duration_minutes ? (
                            <Badge label={fmt.duration(entry.duration_minutes)} tone="neutral" />
                          ) : null}
                        </View>
                        {entry.note ? <RichText text={entry.note} style={styles.body} /> : null}
                        {entryPhotos.length > 0 ? (
                          <View style={styles.photoRow}>
                            {entryPhotos.map((att) => (
                              <AuthenticatedImage
                                key={att.id}
                                path={att.url}
                                style={styles.workLogPhoto}
                                accessibilityLabel={att.caption || att.original_name}
                              />
                            ))}
                          </View>
                        ) : null}
                        {canEditWorkLog ? (
                          <View style={styles.workLogActions}>
                            <Button
                              label={t('common.edit')}
                              variant="ghost"
                              disabled={isOffline || workLogBusy}
                              onPress={() => openEditWorkLog(entry)}
                            />
                            <Button
                              label={t('write.repair.workLog.delete')}
                              variant="ghost"
                              disabled={isOffline || workLogBusy}
                              onPress={() => confirmDeleteWorkLog(entry.id)}
                            />
                          </View>
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              ) : null}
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
            <View style={styles.section}>
              {apiVersion >= 23 && rep.work_log.length > 0 ? (
                <SelectModal
                  label={t('write.repair.workLog.linkPhotoLabel')}
                  placeholder={t('write.repair.workLog.linkPhotoNone')}
                  value={photoWorkLogId}
                  options={photoWorkLogOptions}
                  disabled={isOffline}
                  onSelect={setPhotoWorkLogId}
                />
              ) : null}
              <PhotoPickerSection
                endpoint={`/repairs/${rep.id}/attachments`}
                workLogEntryId={photoWorkLogId > 0 ? photoWorkLogId : undefined}
                onUploaded={() => void repairQuery.refetch()}
              />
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
  workLogPhoto: {
    width: 84,
    height: 84,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  workLogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  originLink: {
    alignSelf: 'flex-start',
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  originBadge: {
    alignSelf: 'flex-start',
  },
});
