import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { hasUserPermission, useAuth } from '@/auth';
import {
  buildUnitGrid,
  compartmentKindLabel,
  findFirstFreeCell,
  formatToolSizeOrNull,
  formatToolStatusDetail,
  TOOL_COMPARTMENT_KINDS,
  TOOL_UNIT_KINDS,
  toolStatusTone,
  unitKindLabel,
} from '@/features/tools/helpers';
import { useToolStorage, useToolUnit } from '@/features/tools/hooks';
import {
  useCreateToolCompartment,
  useDeleteToolUnit,
  useUpdateToolUnit,
} from '@/features/tools/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import type { UnitKey } from '@/lib/units';
import {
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
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

const CELL_SIZE = 76;
const CELL_GAP = 6;

export default function ToolUnitDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const unitId = Number(params.id);

  const unitQuery = useToolUnit(unitId);
  const storageQuery = useToolStorage();
  const updateUnitMutation = useUpdateToolUnit();
  const deleteUnitMutation = useDeleteToolUnit();
  const createCompartmentMutation = useCreateToolCompartment();

  const canWrite = hasUserPermission(user, 'tools.write');
  const canDelete = hasUserPermission(user, 'tools.delete');

  const [actionError, setActionError] = useState<string | null>(null);

  const [editingUnit, setEditingUnit] = useState(false);
  const [editLocationId, setEditLocationId] = useState<number>(0);
  const [editName, setEditName] = useState('');
  const [editKind, setEditKind] = useState<string>('toolbox');
  const [editCols, setEditCols] = useState('1');
  const [editRows, setEditRows] = useState('1');
  const [editNotes, setEditNotes] = useState('');

  const [showAddCompartment, setShowAddCompartment] = useState(false);
  const [compName, setCompName] = useState('');
  const [compKind, setCompKind] = useState<string>('drawer');
  const [compCol, setCompCol] = useState('1');
  const [compRow, setCompRow] = useState('1');
  const [compColSpan, setCompColSpan] = useState('1');
  const [compRowSpan, setCompRowSpan] = useState('1');
  const [compNotes, setCompNotes] = useState('');

  const sizeFmt = useMemo(
    () => ({
      number: fmt.number,
      unit: (u: UnitKey) => t(`units.${u}`),
    }),
    [fmt.number, t],
  );

  const unitKindOptions = useMemo(
    () =>
      TOOL_UNIT_KINDS.map((kind) => ({
        value: kind,
        label: unitKindLabel(kind, t),
      })),
    [t],
  );

  const compartmentKindOptions = useMemo(
    () =>
      TOOL_COMPARTMENT_KINDS.map((kind) => ({
        value: kind,
        label: compartmentKindLabel(kind, t),
      })),
    [t],
  );

  const locationOptions = useMemo(
    () =>
      (storageQuery.data?.locations ?? []).map((loc) => ({
        value: loc.id,
        label: loc.name,
      })),
    [storageQuery.data],
  );

  const unit = unitQuery.data?.unit;
  const location = unitQuery.data?.location;
  const compartments = useMemo(
    () => unitQuery.data?.compartments ?? [],
    [unitQuery.data?.compartments],
  );
  const directTools = unitQuery.data?.tools ?? [];

  const grid = useMemo(
    () => (unit ? buildUnitGrid(unit.columns, unit.rows, compartments) : []),
    [unit, compartments],
  );

  if (unitQuery.isPending && !unitQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.fields.unit') }} />
        <LoadingState />
      </View>
    );
  }

  const openEditUnit = () => {
    if (!unit) return;
    setEditLocationId(unit.location_id);
    setEditName(unit.name);
    setEditKind(unit.kind);
    setEditCols(String(unit.columns));
    setEditRows(String(unit.rows));
    setEditNotes(unit.notes);
    setActionError(null);
    setEditingUnit(true);
  };

  const openAddCompartment = (col0?: number, row0?: number) => {
    if (!unit) return;
    const free =
      col0 !== undefined && row0 !== undefined
        ? { col: col0, row: row0 }
        : findFirstFreeCell(unit.columns, unit.rows, compartments) ?? { col: 0, row: 0 };
    setCompName('');
    setCompKind('drawer');
    setCompCol(String(free.col + 1));
    setCompRow(String(free.row + 1));
    setCompColSpan('1');
    setCompRowSpan('1');
    setCompNotes('');
    setActionError(null);
    setShowAddCompartment(true);
  };

  const handleSaveUnit = async () => {
    if (!unit) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    const cols = Number.parseInt(editCols, 10);
    const rows = Number.parseInt(editRows, 10);
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || cols > 50 || rows < 1 || rows > 50) {
      setActionError(t('tools.validation.invalidGrid'));
      return;
    }
    setActionError(null);
    try {
      await updateUnitMutation.mutateAsync({
        id: unit.id,
        body: {
          location_id: editLocationId || unit.location_id,
          name: trimmed,
          kind: editKind,
          columns: cols,
          rows,
          notes: editNotes.trim(),
        },
      });
      setEditingUnit(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDeleteUnit = () => {
    if (!unit || isOffline) return;
    const keptMsg =
      unit.tool_count > 0
        ? `\n\n${t('tools.delete.keptTools', { count: unit.tool_count })}`
        : '';
    Alert.alert(
      t('tools.delete.unit'),
      `${t('tools.delete.unitBody', { name: unit.name })}${keptMsg}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteUnitMutation
              .mutateAsync(unit.id)
              .then(() => router.back())
              .catch((err) => setActionError(translateError(err)));
          },
        },
      ],
    );
  };

  const handleCreateCompartment = async () => {
    if (!unit) return;
    const trimmed = compName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    const col1 = Number.parseInt(compCol, 10);
    const row1 = Number.parseInt(compRow, 10);
    const colSpan = Number.parseInt(compColSpan, 10);
    const rowSpan = Number.parseInt(compRowSpan, 10);
    if (
      !Number.isInteger(col1) ||
      !Number.isInteger(row1) ||
      !Number.isInteger(colSpan) ||
      !Number.isInteger(rowSpan) ||
      col1 < 1 ||
      row1 < 1 ||
      colSpan < 1 ||
      rowSpan < 1
    ) {
      setActionError(t('tools.validation.invalidPosition'));
      return;
    }
    setActionError(null);
    try {
      await createCompartmentMutation.mutateAsync({
        unit_id: unit.id,
        name: trimmed,
        kind: compKind,
        col: col1 - 1,
        row: row1 - 1,
        col_span: colSpan,
        row_span: rowSpan,
        notes: compNotes.trim(),
      });
      setShowAddCompartment(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const showVisualGrid = unit && unit.columns <= 12 && unit.rows <= 16;

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={unitQuery.isRefetching}
          onRefresh={() => void unitQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: unit?.name ?? t('tools.fields.unit') }} />
      <OfflineBanner onRetry={() => void unitQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {unitQuery.isError && !unit ? (
        <ErrorState error={unitQuery.error} onRetry={() => void unitQuery.refetch()} />
      ) : null}

      {unit ? (
        <>
          {location ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/tools/locations/[id]',
                  params: { id: String(location.id) },
                })
              }
              style={styles.breadcrumb}
              accessibilityRole="button"
            >
              <Ionicons name="arrow-up-outline" size={16} color={colors.accent} />
              <Text style={styles.breadcrumbText}>{location.name}</Text>
            </Pressable>
          ) : null}

          <Card style={styles.heroCard}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{unit.name}</Text>
              <Badge label={unitKindLabel(unit.kind, t)} tone="neutral" />
            </View>
            <Text style={styles.subtitle}>
              {t('tools.layout', { columns: unit.columns, rows: unit.rows })} ·{' '}
              {t('tools.compartmentCount', { count: unit.compartment_count })} ·{' '}
              {t('tools.toolCount', { count: unit.tool_count })}
            </Text>
            {unit.notes ? <Text style={styles.body}>{unit.notes}</Text> : null}

            {canWrite || canDelete ? (
              <View style={styles.actionRow}>
                {canWrite ? (
                  <Button
                    label={t('tools.actions.editUnit')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={openEditUnit}
                    style={styles.flexBtn}
                    testID="unit-edit-button"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    label={t('common.delete')}
                    variant="danger"
                    loading={deleteUnitMutation.isPending}
                    disabled={isOffline}
                    onPress={handleDeleteUnit}
                    style={styles.flexBtn}
                    testID="unit-delete-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          {editingUnit && canWrite ? (
            <Card style={styles.formCard} testID="unit-edit-form">
              <Text style={styles.formTitle}>{t('tools.actions.editUnit')}</Text>
              {locationOptions.length > 1 ? (
                <SelectModal
                  label={t('tools.fields.location')}
                  placeholder={t('tools.fields.location')}
                  value={editLocationId}
                  options={locationOptions}
                  disabled={isOffline || updateUnitMutation.isPending}
                  onSelect={setEditLocationId}
                />
              ) : null}
              <Field
                label={t('tools.fields.name')}
                value={editName}
                onChangeText={setEditName}
                editable={!isOffline && !updateUnitMutation.isPending}
              />
              <SelectModal
                label={t('tools.fields.kind')}
                placeholder={t('tools.fields.kind')}
                value={editKind}
                options={unitKindOptions}
                disabled={isOffline || updateUnitMutation.isPending}
                onSelect={setEditKind}
              />
              <View style={styles.actionRow}>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.columns')}
                    value={editCols}
                    onChangeText={setEditCols}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateUnitMutation.isPending}
                  />
                </View>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.rows')}
                    value={editRows}
                    onChangeText={setEditRows}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateUnitMutation.isPending}
                  />
                </View>
              </View>
              <Field
                label={t('tools.fields.notes')}
                value={editNotes}
                onChangeText={setEditNotes}
                multiline
                numberOfLines={3}
                editable={!isOffline && !updateUnitMutation.isPending}
              />
              <View style={styles.actionRow}>
                <Button
                  label={t('common.cancel')}
                  variant="secondary"
                  onPress={() => setEditingUnit(false)}
                  style={styles.flexBtn}
                />
                <Button
                  label={t('common.save')}
                  loading={updateUnitMutation.isPending}
                  disabled={isOffline}
                  onPress={() => void handleSaveUnit()}
                  style={styles.flexBtn}
                />
              </View>
            </Card>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('tools.sections.grid')}</Text>
              {canWrite ? (
                <Button
                  label={t('tools.actions.addCompartment')}
                  variant="ghost"
                  disabled={isOffline}
                  onPress={() => openAddCompartment()}
                  testID="unit-add-compartment-button"
                />
              ) : null}
            </View>

            {showAddCompartment && canWrite ? (
              <Card style={styles.formCard} testID="unit-add-compartment-form">
                <Text style={styles.formTitle}>{t('tools.actions.addCompartment')}</Text>
                <Field
                  label={t('tools.fields.name')}
                  value={compName}
                  onChangeText={setCompName}
                  editable={!isOffline && !createCompartmentMutation.isPending}
                />
                <SelectModal
                  label={t('tools.fields.kind')}
                  placeholder={t('tools.fields.kind')}
                  value={compKind}
                  options={compartmentKindOptions}
                  disabled={isOffline || createCompartmentMutation.isPending}
                  onSelect={setCompKind}
                />
                <View style={styles.actionRow}>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.column')}
                      value={compCol}
                      onChangeText={setCompCol}
                      keyboardType="number-pad"
                      editable={!isOffline && !createCompartmentMutation.isPending}
                    />
                  </View>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.row')}
                      value={compRow}
                      onChangeText={setCompRow}
                      keyboardType="number-pad"
                      editable={!isOffline && !createCompartmentMutation.isPending}
                    />
                  </View>
                </View>
                <View style={styles.actionRow}>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.width')}
                      value={compColSpan}
                      onChangeText={setCompColSpan}
                      keyboardType="number-pad"
                      editable={!isOffline && !createCompartmentMutation.isPending}
                    />
                  </View>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.height')}
                      value={compRowSpan}
                      onChangeText={setCompRowSpan}
                      keyboardType="number-pad"
                      editable={!isOffline && !createCompartmentMutation.isPending}
                    />
                  </View>
                </View>
                <Text style={styles.hint}>{t('tools.fields.positionHint')}</Text>
                <Field
                  label={t('tools.fields.notes')}
                  value={compNotes}
                  onChangeText={setCompNotes}
                  multiline
                  numberOfLines={3}
                  editable={!isOffline && !createCompartmentMutation.isPending}
                />
                <View style={styles.actionRow}>
                  <Button
                    label={t('common.cancel')}
                    variant="secondary"
                    onPress={() => setShowAddCompartment(false)}
                    style={styles.flexBtn}
                  />
                  <Button
                    label={t('common.save')}
                    loading={createCompartmentMutation.isPending}
                    disabled={isOffline}
                    onPress={() => void handleCreateCompartment()}
                    style={styles.flexBtn}
                  />
                </View>
              </Card>
            ) : null}

            {showVisualGrid ? (
              <Card style={styles.gridCard}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View
                    style={{
                      width: unit.columns * CELL_SIZE + (unit.columns - 1) * CELL_GAP,
                      height: unit.rows * CELL_SIZE + (unit.rows - 1) * CELL_GAP,
                      position: 'relative',
                    }}
                  >
                    {grid.map((rowCells, r) =>
                      rowCells.map((cell, c) => {
                        if (cell.kind !== 'empty') return null;
                        const left = c * (CELL_SIZE + CELL_GAP);
                        const top = r * (CELL_SIZE + CELL_GAP);
                        return (
                          <Pressable
                            key={`empty-${c}-${r}`}
                            disabled={!canWrite || isOffline}
                            onPress={() => openAddCompartment(c, r)}
                            accessibilityRole="button"
                            accessibilityLabel={t('tools.actions.addCompartmentAt', {
                              col: c + 1,
                              row: r + 1,
                            })}
                            style={[
                              styles.emptyCell,
                              { left, top, width: CELL_SIZE, height: CELL_SIZE },
                            ]}
                          >
                            {canWrite && !isOffline ? (
                              <Ionicons name="add" size={18} color={colors.textMuted} />
                            ) : null}
                          </Pressable>
                        );
                      }),
                    )}

                    {compartments.map((comp) => {
                      const left = comp.col * (CELL_SIZE + CELL_GAP);
                      const top = comp.row * (CELL_SIZE + CELL_GAP);
                      const width =
                        comp.col_span * CELL_SIZE + (comp.col_span - 1) * CELL_GAP;
                      const height =
                        comp.row_span * CELL_SIZE + (comp.row_span - 1) * CELL_GAP;
                      return (
                        <Pressable
                          key={comp.id}
                          onPress={() =>
                            router.push({
                              pathname: '/tools/compartments/[id]',
                              params: { id: String(comp.id) },
                            })
                          }
                          accessibilityRole="button"
                          style={[styles.compCell, { left, top, width, height }]}
                          testID={`grid-compartment-${comp.id}`}
                        >
                          <Text style={styles.compCellName} numberOfLines={2}>
                            {comp.name}
                          </Text>
                          <Text style={styles.compCellMeta} numberOfLines={1}>
                            {comp.tool_count}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </Card>
            ) : null}

            {compartments.length > 0 ? (
              <Card style={styles.listCard}>
                {compartments.map((comp) => (
                  <ListRow
                    key={comp.id}
                    title={comp.name}
                    subtitle={`${compartmentKindLabel(comp.kind, t)} · (${comp.col + 1}, ${comp.row + 1})`}
                    trailing={
                      <Badge
                        label={t('tools.toolCount', { count: comp.tool_count })}
                        tone="neutral"
                      />
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/tools/compartments/[id]',
                        params: { id: String(comp.id) },
                      })
                    }
                  />
                ))}
              </Card>
            ) : (
              <Card>
                <Text style={styles.subtitle}>{t('tools.noCompartments')}</Text>
              </Card>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('tools.sections.onUnit')}</Text>
              {canWrite ? (
                <Button
                  label={t('tools.actions.addToolHere')}
                  variant="ghost"
                  disabled={isOffline}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/form',
                      params: { unitId: String(unit.id) },
                    })
                  }
                  testID="unit-add-tool-button"
                />
              ) : null}
            </View>

            {directTools.length === 0 ? (
              <Card>
                <Text style={styles.subtitle}>{t('tools.noTools')}</Text>
              </Card>
            ) : (
              <Card style={styles.listCard}>
                {directTools.map((tool) => {
                  const sizeLabel = formatToolSizeOrNull(tool.size_mm, tool.standard, sizeFmt);
                  const sub = [sizeLabel, tool.category || null].filter(Boolean).join(' · ');
                  return (
                    <ListRow
                      key={tool.id}
                      title={tool.name}
                      subtitle={sub || undefined}
                      trailing={
                        <Badge
                          label={formatToolStatusDetail(tool, t)}
                          tone={toolStatusTone(tool.status)}
                        />
                      }
                      onPress={() =>
                        router.push({
                          pathname: '/tools/[id]',
                          params: { id: String(tool.id) },
                        })
                      }
                    />
                  );
                })}
              </Card>
            )}
          </View>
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
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  breadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget.min,
  },
  breadcrumbText: {
    ...typography.body,
    color: colors.accent,
    fontWeight: '600',
  },
  heroCard: {
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  formCard: {
    gap: spacing.sm,
  },
  formTitle: {
    ...typography.heading,
    color: colors.text,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  gridCard: {
    padding: spacing.md,
  },
  emptyCell: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  compCell: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.xs,
    justifyContent: 'space-between',
  },
  compCellName: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '600',
  },
  compCellMeta: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '700',
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
