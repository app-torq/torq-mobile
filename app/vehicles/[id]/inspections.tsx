import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  INSPECTIONS_MIN_API_VERSION,
  type Inspection,
  inspectionDueStatus,
  inspectionResultLabel,
  inspectionResultTone,
  type InspectionType,
} from '@/features/inspections/helpers';
import { useInspections, useInspectionTypes } from '@/features/inspections/hooks';
import {
  useDeleteInspectionType,
  useSetInspectionTracking,
} from '@/features/inspections/mutations';
import { useVehicle } from '@/features/read/hooks';
import { todayIsoDate } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function VehicleInspectionsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const supported = apiVersion >= INSPECTIONS_MIN_API_VERSION;
  const allowed = canSeeArea(user, 'inspections.view');

  const vehicleQuery = useVehicle(vehicleId);
  const typesQuery = useInspectionTypes(vehicleId);
  const inspectionsQuery = useInspections(vehicleId);
  const setTracking = useSetInspectionTracking(vehicleId);
  const deleteType = useDeleteInspectionType(vehicleId);

  const [toggleError, setToggleError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const v = vehicleQuery.data;
  const types = useMemo(() => typesQuery.data ?? [], [typesQuery.data]);
  const inspections = useMemo(() => inspectionsQuery.data ?? [], [inspectionsQuery.data]);

  const inspectionsById = useMemo(
    () => new Map<number, Inspection>(inspections.map((item) => [item.id, item])),
    [inspections],
  );

  const countByTypeId = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of inspections) {
      counts.set(item.inspection_type_id, (counts.get(item.inspection_type_id) ?? 0) + 1);
    }
    return counts;
  }, [inspections]);

  if (!allowed || !supported) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: t('inspections.title') }} />
        <EmptyState title={t('inspections.noAccess')} />
      </View>
    );
  }

  const isLoading =
    (vehicleQuery.isPending && !v) ||
    (typesQuery.isPending && !typesQuery.data) ||
    (inspectionsQuery.isPending && !inspectionsQuery.data);

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('inspections.title') }} />
        <LoadingState />
      </View>
    );
  }

  const isRefreshing =
    vehicleQuery.isRefetching || typesQuery.isRefetching || inspectionsQuery.isRefetching;
  const handleRefresh = () => {
    void vehicleQuery.refetch();
    void typesQuery.refetch();
    void inspectionsQuery.refetch();
  };

  if ((typesQuery.isError && !typesQuery.data) || (inspectionsQuery.isError && !inspectionsQuery.data)) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('inspections.title') }} />
        <OfflineBanner onRetry={handleRefresh} />
        <ErrorState
          error={typesQuery.error ?? inspectionsQuery.error}
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  const inspectionTracking = Boolean(v?.inspection_tracking);
  const canManageTracking = hasUserPermission(user, 'inspection_tracking.manage', v);
  const canWrite = hasUserPermission(user, 'inspections.write', v);
  const canDelete = hasUserPermission(user, 'inspections.delete', v);
  const writesEnabled = inspectionTracking && !isOffline;
  const unit = vehicleDistanceUnit(v);
  const today = todayIsoDate();

  const handleToggleTracking = (enabled: boolean) => {
    setToggleError(null);
    void setTracking.mutateAsync(enabled).catch((err: unknown) => {
      setToggleError(translateError(err));
    });
  };

  const handleDeleteType = (type: InspectionType) => {
    const count = countByTypeId.get(type.id) ?? 0;
    const message =
      count > 0
        ? t('inspections.types.deleteBodyInspections', { name: type.name, count })
        : t('inspections.types.deleteBody', { name: type.name });
    Alert.alert(t('inspections.types.deleteTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setActionError(null);
          void deleteType.mutateAsync(type.id).catch((err: unknown) => {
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
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('inspections.title') }} />
      <OfflineBanner onRetry={handleRefresh} />

      {canManageTracking ? (
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleMeta}>
              <Text style={styles.toggleTitle}>{t('inspections.trackingToggle')}</Text>
              <Text style={styles.toggleHint}>{t('inspections.trackingToggleHint')}</Text>
            </View>
            <Switch
              value={inspectionTracking}
              onValueChange={handleToggleTracking}
              disabled={isOffline || setTracking.isPending}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.text}
              accessibilityLabel={t('inspections.trackingToggle')}
              testID="inspection-tracking-switch"
            />
          </View>
          {toggleError ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {toggleError}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {!inspectionTracking ? (
        <Card style={styles.noticeCard}>
          <Text style={styles.noticeText} testID="inspection-tracking-off-notice">
            {t('inspections.trackingOffNotice')}
          </Text>
        </Card>
      ) : null}

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t('inspections.types.label')}
          </Text>
          {canWrite && inspectionTracking ? (
            <Button
              label={t('inspections.types.add')}
              variant="secondary"
              disabled={!writesEnabled}
              onPress={() =>
                router.push({
                  pathname: '/vehicles/[id]/inspection-type-form',
                  params: { id: String(vehicleId) },
                })
              }
              testID="inspection-type-add-button"
            />
          ) : null}
        </View>

        {types.length === 0 ? (
          <EmptyState
            title={t('inspections.types.label')}
            subtitle={
              inspectionTracking ? t('inspections.types.empty') : t('inspections.emptyOff')
            }
          />
        ) : (
          <View style={styles.list}>
            {types.map((type) => {
              const dueStatus = inspectionDueStatus(type.next_due_date, type.lead_days, today);
              const latest =
                type.latest_inspection_id != null
                  ? inspectionsById.get(type.latest_inspection_id)
                  : undefined;

              return (
                <Card key={type.id} style={styles.typeCard} testID={`inspection-type-card-${type.id}`}>
                  <View style={styles.typeHeader}>
                    <View style={styles.typeTitleBlock}>
                      <Text style={styles.typeName}>{type.name}</Text>
                      <Text style={styles.typeInterval}>
                        {t('inspections.types.every', { count: type.interval_months })}
                      </Text>
                    </View>
                    {dueStatus ? (
                      <Badge
                        label={
                          dueStatus === 'overdue'
                            ? t('inspections.due.overdue')
                            : t('inspections.due.dueSoon')
                        }
                        tone={dueStatus === 'overdue' ? 'danger' : 'warning'}
                      />
                    ) : null}
                  </View>

                  <View style={styles.metaBlock}>
                    <Text style={styles.metaText}>
                      {t('inspections.nextDue')}:{' '}
                      {type.next_due_date ? fmt.date(type.next_due_date) : t('inspections.never')}
                    </Text>
                    {latest ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/inspections/[id]',
                            params: { id: String(latest.id) },
                          })
                        }
                        style={styles.latestRow}
                        testID={`inspection-type-latest-${type.id}`}
                      >
                        <Text style={styles.latestLink}>
                          {t('inspections.latest')}: {fmt.date(latest.inspection_date)}
                        </Text>
                        <Badge
                          label={inspectionResultLabel(latest.result, t)}
                          tone={inspectionResultTone(latest.result)}
                        />
                      </Pressable>
                    ) : (
                      <Text style={styles.metaText}>
                        {t('inspections.latest')}: {t('inspections.never')}
                      </Text>
                    )}
                  </View>

                  {(canWrite || canDelete) && inspectionTracking ? (
                    <View style={styles.typeActions}>
                      {canWrite ? (
                        <Button
                          label={t('inspections.record')}
                          disabled={!writesEnabled}
                          onPress={() =>
                            router.push({
                              pathname: '/vehicles/[id]/inspection-form',
                              params: { id: String(vehicleId), typeId: String(type.id) },
                            })
                          }
                          style={styles.primaryActionBtn}
                          testID={`inspection-record-for-type-${type.id}`}
                        />
                      ) : null}
                      {canWrite ? (
                        <Button
                          label={t('common.edit')}
                          variant="secondary"
                          disabled={!writesEnabled}
                          onPress={() =>
                            router.push({
                              pathname: '/vehicles/[id]/inspection-type-form',
                              params: { id: String(vehicleId), typeId: String(type.id) },
                            })
                          }
                          testID={`inspection-type-edit-${type.id}`}
                        />
                      ) : null}
                      {canDelete ? (
                        <Button
                          label={t('common.delete')}
                          variant="ghost"
                          disabled={!writesEnabled || deleteType.isPending}
                          onPress={() => handleDeleteType(type)}
                          testID={`inspection-type-delete-${type.id}`}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t('inspections.list.label')}
          </Text>
          {canWrite && inspectionTracking && types.length > 0 ? (
            <Button
              label={t('inspections.record')}
              disabled={!writesEnabled}
              onPress={() =>
                router.push({
                  pathname: '/vehicles/[id]/inspection-form',
                  params: { id: String(vehicleId) },
                })
              }
              testID="inspection-record-button"
            />
          ) : null}
        </View>

        {inspections.length === 0 ? (
          <Card>
            <Text style={styles.muted}>{t('inspections.list.empty')}</Text>
          </Card>
        ) : (
          <Card style={styles.listCard}>
            {inspections.map((item) => {
              const subtitleParts: string[] = [fmt.date(item.inspection_date)];
              if (v?.has_odometer && item.odometer_km != null) {
                subtitleParts.push(fmt.distance(item.odometer_km, unit));
              }
              if (item.defects.length > 0) {
                subtitleParts.push(
                  t('inspections.defects.count', { count: item.defects.length }),
                );
              }

              return (
                <ListRow
                  key={item.id}
                  title={item.inspection_type_name}
                  subtitle={subtitleParts.join(' · ')}
                  trailing={
                    <Badge
                      label={inspectionResultLabel(item.result, t)}
                      tone={inspectionResultTone(item.result)}
                    />
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/inspections/[id]',
                      params: { id: String(item.id) },
                    })
                  }
                  testID={`inspection-row-${item.id}`}
                />
              );
            })}
          </Card>
        )}
      </View>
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
  toggleCard: {
    gap: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: touchTarget.min,
  },
  toggleMeta: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  toggleHint: {
    ...typography.caption,
    color: colors.textSecondary,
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
    ...typography.caption,
    color: colors.danger,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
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
  typeCard: {
    gap: spacing.sm,
  },
  typeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  typeTitleBlock: {
    flex: 1,
    gap: 2,
  },
  typeName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  typeInterval: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metaBlock: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  latestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 32,
  },
  latestLink: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '600',
  },
  typeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  primaryActionBtn: {
    flexGrow: 1,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
