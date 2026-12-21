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
import {
  compartmentKindLabel,
  formatToolSizeOrNull,
  formatToolStatusDetail,
  TOOL_COMPARTMENT_KINDS,
  toolStatusTone,
} from '@/features/tools/helpers';
import { useToolCompartment, useToolStorage } from '@/features/tools/hooks';
import {
  useDeleteToolCompartment,
  useUpdateToolCompartment,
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
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function ToolCompartmentDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const compartmentId = Number(params.id);

  const compQuery = useToolCompartment(compartmentId);
  const storageQuery = useToolStorage();
  const updateCompMutation = useUpdateToolCompartment();
  const deleteCompMutation = useDeleteToolCompartment();

  const canWrite = hasUserPermission(user, 'tools.write');
  const canDelete = hasUserPermission(user, 'tools.delete');

  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editUnitId, setEditUnitId] = useState<number>(0);
  const [editName, setEditName] = useState('');
  const [editKind, setEditKind] = useState<string>('drawer');
  const [editCol, setEditCol] = useState('1');
  const [editRow, setEditRow] = useState('1');
  const [editColSpan, setEditColSpan] = useState('1');
  const [editRowSpan, setEditRowSpan] = useState('1');
  const [editNotes, setEditNotes] = useState('');

  const sizeFmt = useMemo(
    () => ({
      number: fmt.number,
      unit: (u: UnitKey) => t(`units.${u}`),
    }),
    [fmt.number, t],
  );

  const kindOptions = useMemo(
    () =>
      TOOL_COMPARTMENT_KINDS.map((kind) => ({
        value: kind,
        label: compartmentKindLabel(kind, t),
      })),
    [t],
  );

  const unitOptions = useMemo(() => {
    const opts: { value: number; label: string }[] = [];
    for (const loc of storageQuery.data?.locations ?? []) {
      for (const u of loc.units) {
        opts.push({ value: u.id, label: `${loc.name} › ${u.name}` });
      }
    }
    return opts;
  }, [storageQuery.data]);

  if (compQuery.isPending && !compQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.fields.compartment') }} />
        <LoadingState />
      </View>
    );
  }

  const comp = compQuery.data?.compartment;
  const location = compQuery.data?.location;
  const unit = compQuery.data?.unit;
  const tools = compQuery.data?.tools ?? [];

  const openEdit = () => {
    if (!comp) return;
    setEditUnitId(comp.unit_id);
    setEditName(comp.name);
    setEditKind(comp.kind);
    setEditCol(String(comp.col + 1));
    setEditRow(String(comp.row + 1));
    setEditColSpan(String(comp.col_span));
    setEditRowSpan(String(comp.row_span));
    setEditNotes(comp.notes);
    setActionError(null);
    setEditing(true);
  };

  const handleSave = async () => {
    if (!comp) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setActionError(t('tools.validation.nameRequired'));
      return;
    }
    const col1 = Number.parseInt(editCol, 10);
    const row1 = Number.parseInt(editRow, 10);
    const colSpan = Number.parseInt(editColSpan, 10);
    const rowSpan = Number.parseInt(editRowSpan, 10);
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
      await updateCompMutation.mutateAsync({
        id: comp.id,
        body: {
          unit_id: editUnitId || comp.unit_id,
          name: trimmed,
          kind: editKind,
          col: col1 - 1,
          row: row1 - 1,
          col_span: colSpan,
          row_span: rowSpan,
          notes: editNotes.trim(),
        },
      });
      setEditing(false);
    } catch (err) {
      setActionError(translateError(err));
    }
  };

  const handleDelete = () => {
    if (!comp || isOffline) return;
    const keptMsg =
      comp.tool_count > 0
        ? `\n\n${t('tools.delete.keptTools', { count: comp.tool_count })}`
        : '';
    Alert.alert(
      t('tools.delete.compartment'),
      `${t('tools.delete.compartmentBody', { name: comp.name })}${keptMsg}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void deleteCompMutation
              .mutateAsync(comp.id)
              .then(() => router.back())
              .catch((err) => setActionError(translateError(err)));
          },
        },
      ],
    );
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={compQuery.isRefetching}
          onRefresh={() => void compQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: comp?.name ?? t('tools.fields.compartment') }} />
      <OfflineBanner onRetry={() => void compQuery.refetch()} />

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {compQuery.isError && !comp ? (
        <ErrorState error={compQuery.error} onRetry={() => void compQuery.refetch()} />
      ) : null}

      {comp ? (
        <>
          {location && unit ? (
            <View style={styles.breadcrumbRow}>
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
                <Text style={styles.breadcrumbText}>{location.name}</Text>
              </Pressable>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/tools/units/[id]',
                    params: { id: String(unit.id) },
                  })
                }
                style={styles.breadcrumb}
                accessibilityRole="button"
              >
                <Text style={styles.breadcrumbText}>{unit.name}</Text>
              </Pressable>
            </View>
          ) : null}

          <Card style={styles.heroCard}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{comp.name}</Text>
              <Badge label={compartmentKindLabel(comp.kind, t)} tone="neutral" />
            </View>
            <Text style={styles.subtitle}>
              ({comp.col + 1}, {comp.row + 1}) · {comp.col_span} × {comp.row_span} ·{' '}
              {t('tools.toolCount', { count: comp.tool_count })}
            </Text>
            {comp.notes ? <Text style={styles.body}>{comp.notes}</Text> : null}

            {canWrite || canDelete ? (
              <View style={styles.actionRow}>
                {canWrite ? (
                  <Button
                    label={t('tools.actions.editCompartment')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={openEdit}
                    style={styles.flexBtn}
                    testID="compartment-edit-button"
                  />
                ) : null}
                {canDelete ? (
                  <Button
                    label={t('common.delete')}
                    variant="danger"
                    loading={deleteCompMutation.isPending}
                    disabled={isOffline}
                    onPress={handleDelete}
                    style={styles.flexBtn}
                    testID="compartment-delete-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          {editing && canWrite ? (
            <Card style={styles.formCard} testID="compartment-edit-form">
              <Text style={styles.formTitle}>{t('tools.actions.editCompartment')}</Text>
              {unitOptions.length > 1 ? (
                <SelectModal
                  label={t('tools.fields.unit')}
                  placeholder={t('tools.fields.unit')}
                  value={editUnitId}
                  options={unitOptions}
                  disabled={isOffline || updateCompMutation.isPending}
                  onSelect={setEditUnitId}
                />
              ) : null}
              <Field
                label={t('tools.fields.name')}
                value={editName}
                onChangeText={setEditName}
                editable={!isOffline && !updateCompMutation.isPending}
              />
              <SelectModal
                label={t('tools.fields.kind')}
                placeholder={t('tools.fields.kind')}
                value={editKind}
                options={kindOptions}
                disabled={isOffline || updateCompMutation.isPending}
                onSelect={setEditKind}
              />
              <View style={styles.actionRow}>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.column')}
                    value={editCol}
                    onChangeText={setEditCol}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateCompMutation.isPending}
                  />
                </View>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.row')}
                    value={editRow}
                    onChangeText={setEditRow}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateCompMutation.isPending}
                  />
                </View>
              </View>
              <View style={styles.actionRow}>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.width')}
                    value={editColSpan}
                    onChangeText={setEditColSpan}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateCompMutation.isPending}
                  />
                </View>
                <View style={styles.flexBtn}>
                  <Field
                    label={t('tools.fields.height')}
                    value={editRowSpan}
                    onChangeText={setEditRowSpan}
                    keyboardType="number-pad"
                    editable={!isOffline && !updateCompMutation.isPending}
                  />
                </View>
              </View>
              <Field
                label={t('tools.fields.notes')}
                value={editNotes}
                onChangeText={setEditNotes}
                multiline
                numberOfLines={3}
                editable={!isOffline && !updateCompMutation.isPending}
              />
              <View style={styles.actionRow}>
                <Button
                  label={t('common.cancel')}
                  variant="secondary"
                  onPress={() => setEditing(false)}
                  style={styles.flexBtn}
                />
                <Button
                  label={t('common.save')}
                  loading={updateCompMutation.isPending}
                  disabled={isOffline}
                  onPress={() => void handleSave()}
                  style={styles.flexBtn}
                />
              </View>
            </Card>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('tools.sections.tools')}</Text>
              {canWrite ? (
                <Button
                  label={t('tools.actions.addToolHere')}
                  variant="ghost"
                  disabled={isOffline}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/form',
                      params: { compartmentId: String(comp.id) },
                    })
                  }
                  testID="compartment-add-tool-button"
                />
              ) : null}
            </View>

            {tools.length === 0 ? (
              <Card>
                <Text style={styles.subtitle}>{t('tools.noTools')}</Text>
              </Card>
            ) : (
              <Card style={styles.listCard}>
                {tools.map((tool) => {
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
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  breadcrumb: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
