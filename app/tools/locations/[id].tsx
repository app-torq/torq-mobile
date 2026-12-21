import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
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
import { hasUserPermission, useAuth } from '@/auth';
import { moveItem, TOOL_UNIT_KINDS, unitKindLabel } from '@/features/tools/helpers';
import { useToolLocation } from '@/features/tools/hooks';
import {
  useCreateToolUnit,
  useDeleteToolLocation,
  useReorderToolUnits,
  useUpdateToolLocation,
} from '@/features/tools/mutations';
import { translateError } from '@/i18n/translateError';
import {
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
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function ToolLocationDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const locationId = Number(params.id);

  const locationQuery = useToolLocation(locationId);
  const updateLocationMutation = useUpdateToolLocation();
  const deleteLocationMutation = useDeleteToolLocation();
  const createUnitMutation = useCreateToolUnit();
  const reorderUnitsMutation = useReorderToolUnits(locationId);

  const canWrite = hasUserPermission(user, 'tools.write');
  const canDelete = hasUserPermission(user, 'tools.delete');

  const [actionError, setActionError] = useState<string | null>(null);
  const [editingLocation, setEditingLocation] = useState(false);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [showAddUnit, setShowAddUnit] = useState(false);
  const [unitName, setUnitName] = useState('');
  const [unitKind, setUnitKind] = useState<string>('toolbox');
  const [unitCols, setUnitCols] = useState('2');
  const [unitRows, setUnitRows] = useState('4');
  const [unitNotes, setUnitNotes] = useState('');

  const unitKindOptions = useMemo(
    () =>
      TOOL_UNIT_KINDS.map((kind) => ({
        value: kind,
        label: unitKindLabel(kind, t),
      })),
    [t],
  );

  if (locationQuery.isPending && !locationQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.fields.location') }} />
        <LoadingState />
      </View>
    );
  }

  const loc = locationQuery.data?.location;
  const units = locationQuery.data?.units ?? [];

  const openEditLocation = () => {
    if (!loc) return;
    setEditName(loc.name);
    setEditNotes(loc.notes);
    setActionError(null);
    setEditingLocation(true);
  };

  const handleSaveLocation = async () => {
    if (!loc) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    setActionError(null);
    try {
      await updateLocationMutation.mutateAsync({
        id: loc.id,
        body: { name: trimmed, notes: editNotes.trim() },
      });
      setEditingLocation(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDeleteLocation = () => {
    if (!loc || isOffline) return;
    const keptMsg =
      loc.tool_count > 0
        ? `\n\n${t('tools.delete.keptTools', { count: loc.tool_count })}`
        : '';
    Alert.alert(
      t('tools.delete.location'),
      `${t('tools.delete.locationBody', { name: loc.name })}${keptMsg}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteLocationMutation
              .mutateAsync(loc.id)
              .then(() => router.back())
              .catch((err) => setActionError(translateError(err)));
          },
        },
      ],
    );
  };

  const handleCreateUnit = async () => {
    const trimmed = unitName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    const cols = Number.parseInt(unitCols, 10);
    const rows = Number.parseInt(unitRows, 10);
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || cols > 50 || rows < 1 || rows > 50) {
      setActionError(t('tools.validation.invalidGrid'));
      return;
    }
    setActionError(null);
    try {
      await createUnitMutation.mutateAsync({
        location_id: locationId,
        name: trimmed,
        kind: unitKind,
        columns: cols,
        rows,
        notes: unitNotes.trim(),
      });
      setUnitName('');
      setUnitKind('toolbox');
      setUnitCols('2');
      setUnitRows('4');
      setUnitNotes('');
      setShowAddUnit(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleMoveUnit = async (index: number, delta: -1 | 1) => {
    const next = moveItem(units, index, delta);
    setActionError(null);
    try {
      await reorderUnitsMutation.mutateAsync(next.map((u) => u.id));
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={locationQuery.isRefetching}
          onRefresh={() => void locationQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: loc?.name ?? t('tools.fields.location') }} />
      <OfflineBanner onRetry={() => void locationQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {locationQuery.isError && !loc ? (
        <ErrorState error={locationQuery.error} onRetry={() => void locationQuery.refetch()} />
      ) : null}

      {loc ? (
        <>
          <Card style={styles.heroCard}>
            <Text style={styles.title}>{loc.name}</Text>
            <Text style={styles.subtitle}>
              {t('tools.unitCount', { count: loc.unit_count })} ·{' '}
              {t('tools.toolCount', { count: loc.tool_count })}
            </Text>
            {loc.notes ? <Text style={styles.body}>{loc.notes}</Text> : null}

            {canWrite || canDelete ? (
              <View style={styles.actionRow}>
                {canWrite ? (
                  <Button
                    label={t('tools.actions.editLocation')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={openEditLocation}
                    style={styles.flexBtn}
                    testID="location-edit-button"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    label={t('common.delete')}
                    variant="danger"
                    loading={deleteLocationMutation.isPending}
                    disabled={isOffline}
                    onPress={handleDeleteLocation}
                    style={styles.flexBtn}
                    testID="location-delete-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          {editingLocation && canWrite ? (
            <Card style={styles.formCard} testID="location-edit-form">
              <Text style={styles.formTitle}>{t('tools.actions.editLocation')}</Text>
              <Field
                label={t('tools.fields.name')}
                value={editName}
                onChangeText={setEditName}
                editable={!isOffline && !updateLocationMutation.isPending}
              />
              <Field
                label={t('tools.fields.notes')}
                value={editNotes}
                onChangeText={setEditNotes}
                multiline
                numberOfLines={3}
                editable={!isOffline && !updateLocationMutation.isPending}
              />
              <View style={styles.actionRow}>
                <Button
                  label={t('common.cancel')}
                  variant="secondary"
                  onPress={() => setEditingLocation(false)}
                  style={styles.flexBtn}
                />
                <Button
                  label={t('common.save')}
                  loading={updateLocationMutation.isPending}
                  disabled={isOffline}
                  onPress={() => void handleSaveLocation()}
                  style={styles.flexBtn}
                />
              </View>
            </Card>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('tools.sections.units')}</Text>
              {canWrite ? (
                <Button
                  label={t('tools.actions.addUnit')}
                  variant="ghost"
                  disabled={isOffline}
                  onPress={() => {
                    setActionError(null);
                    setShowAddUnit((prev) => !prev);
                  }}
                  testID="location-add-unit-button"
                />
              ) : null}
            </View>

            {showAddUnit && canWrite ? (
              <Card style={styles.formCard} testID="location-add-unit-form">
                <Text style={styles.formTitle}>{t('tools.actions.addUnit')}</Text>
                <Field
                  label={t('tools.fields.name')}
                  value={unitName}
                  onChangeText={setUnitName}
                  editable={!isOffline && !createUnitMutation.isPending}
                />
                <SelectModal
                  label={t('tools.fields.kind')}
                  placeholder={t('tools.fields.kind')}
                  value={unitKind}
                  options={unitKindOptions}
                  disabled={isOffline || createUnitMutation.isPending}
                  onSelect={setUnitKind}
                />
                <View style={styles.actionRow}>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.columns')}
                      value={unitCols}
                      onChangeText={setUnitCols}
                      keyboardType="number-pad"
                      editable={!isOffline && !createUnitMutation.isPending}
                    />
                  </View>
                  <View style={styles.flexBtn}>
                    <Field
                      label={t('tools.fields.rows')}
                      value={unitRows}
                      onChangeText={setUnitRows}
                      keyboardType="number-pad"
                      editable={!isOffline && !createUnitMutation.isPending}
                    />
                  </View>
                </View>
                <Text style={styles.hint}>{t('tools.fields.layoutHint')}</Text>
                <Field
                  label={t('tools.fields.notes')}
                  value={unitNotes}
                  onChangeText={setUnitNotes}
                  multiline
                  numberOfLines={3}
                  editable={!isOffline && !createUnitMutation.isPending}
                />
                <View style={styles.actionRow}>
                  <Button
                    label={t('common.cancel')}
                    variant="secondary"
                    onPress={() => setShowAddUnit(false)}
                    style={styles.flexBtn}
                  />
                  <Button
                    label={t('common.save')}
                    loading={createUnitMutation.isPending}
                    disabled={isOffline}
                    onPress={() => void handleCreateUnit()}
                    style={styles.flexBtn}
                  />
                </View>
              </Card>
            ) : null}

            {units.length === 0 ? (
              <EmptyState title={t('tools.noUnits')} />
            ) : (
              <View style={styles.cardStack}>
                {units.map((unit, idx) => (
                  <Card key={unit.id} style={styles.unitCard}>
                    <View style={styles.unitRow}>
                      <Pressable
                        style={styles.unitMain}
                        onPress={() =>
                          router.push({
                            pathname: '/tools/units/[id]',
                            params: { id: String(unit.id) },
                          })
                        }
                        accessibilityRole="button"
                        testID={`unit-row-${unit.id}`}
                      >
                        <View style={styles.unitTitleRow}>
                          <Text style={styles.unitName}>{unit.name}</Text>
                          <Badge label={unitKindLabel(unit.kind, t)} tone="neutral" />
                        </View>
                        <Text style={styles.subtitle}>
                          {t('tools.layout', { columns: unit.columns, rows: unit.rows })} ·{' '}
                          {t('tools.compartmentCount', { count: unit.compartment_count })} ·{' '}
                          {t('tools.toolCount', { count: unit.tool_count })}
                        </Text>
                      </Pressable>

                      {canWrite && units.length > 1 ? (
                        <View style={styles.reorderCol}>
                          <Pressable
                            disabled={idx === 0 || isOffline || reorderUnitsMutation.isPending}
                            onPress={() => void handleMoveUnit(idx, -1)}
                            accessibilityRole="button"
                            accessibilityLabel={t('tools.actions.moveUp', { name: unit.name })}
                            style={[
                              styles.iconBtn,
                              (idx === 0 || isOffline) && styles.iconBtnDisabled,
                            ]}
                          >
                            <Ionicons name="chevron-up" size={20} color={colors.text} />
                          </Pressable>
                          <Pressable
                            disabled={
                              idx === units.length - 1 ||
                              isOffline ||
                              reorderUnitsMutation.isPending
                            }
                            onPress={() => void handleMoveUnit(idx, 1)}
                            accessibilityRole="button"
                            accessibilityLabel={t('tools.actions.moveDown', { name: unit.name })}
                            style={[
                              styles.iconBtn,
                              (idx === units.length - 1 || isOffline) &&
                                styles.iconBtnDisabled,
                            ]}
                          >
                            <Ionicons name="chevron-down" size={20} color={colors.text} />
                          </Pressable>
                        </View>
                      ) : (
                        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                      )}
                    </View>
                  </Card>
                ))}
              </View>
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
  heroCard: {
    gap: spacing.sm,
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
  cardStack: {
    gap: spacing.sm,
  },
  unitCard: {
    padding: spacing.md,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  unitMain: {
    flex: 1,
    gap: 4,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  unitTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  unitName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  reorderCol: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
});
