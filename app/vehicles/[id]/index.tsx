import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, Switch, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { CONDITION_REPORTS_MIN_API_VERSION } from '@/features/condition/helpers';
import { DAMAGE_MAP_MIN_API_VERSION } from '@/features/damageMap/helpers';
import { HANDOVER_MIN_API_VERSION } from '@/features/export/exportHandover';
import {
  type ExportFormat,
  exportVehicleHistory,
  HISTORY_PDF_PHOTO_MIN_API_VERSION,
  slugifyVehicleName,
} from '@/features/export/exportHistory';
import { shouldShowFuelEntry } from '@/features/fuel/helpers';
import { shouldShowInspectionsEntry } from '@/features/inspections/helpers';
import { useInspections } from '@/features/inspections/hooks';
import { useVehicle, useVehicleFillUps } from '@/features/read/hooks';
import { fuelTypeLabel } from '@/features/read/labels';
import { formatSaleSummary, VEHICLE_SALE_MIN_API_VERSION } from '@/features/sale/helpers';
import { useUnarchiveVehicle } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { powerW } from '@/lib/format';
import { useFormatter, vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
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
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

export default function VehicleOverviewScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user, serverUrl, token, userAgent, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [includePhoto, setIncludePhoto] = useState(false);
  const [unarchiveError, setUnarchiveError] = useState<string | null>(null);

  const vehicleQuery = useVehicle(vehicleId);
  const fillUpsQuery = useVehicleFillUps(vehicleId);
  const inspectionsQuery = useInspections(vehicleId);
  const unarchiveVehicle = useUnarchiveVehicle(vehicleId);
  const v = vehicleQuery.data;

  const showLogbook = canSeeArea(user, 'service_logs.view');
  const showReminders = canSeeArea(user, 'reminders.view');
  const showRepairs = canSeeArea(user, 'repairs.view');
  const showTyres = canSeeArea(user, 'tyres.view');
  const showFuel = canSeeArea(user, 'fuel.view');
  const showAccessories = canSeeArea(user, 'accessories.view');
  const showLibrary = canSeeArea(user, 'library.view');
  const showCondition = canSeeArea(user, 'condition_reports.view');
  const showInspections = canSeeArea(user, 'inspections.view');

  if (vehicleQuery.isPending && !v) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: '' }} />
        <LoadingState />
      </View>
    );
  }

  const title = v ? vehicleTitle(v) : t('tabs.vehicles');
  const unit = vehicleDistanceUnit(v);
  const watts = v ? powerW(v) : null;
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const canEditVehicle = hasUserPermission(user, 'vehicles.edit', v);
  const canExport = hasUserPermission(user, 'history.export', v);
  const canManageFuelLogging = hasUserPermission(user, 'fuel_logging.manage', v);
  const canManageInspectionTracking = hasUserPermission(user, 'inspection_tracking.manage', v);
  const showFuelRow = shouldShowFuelEntry({
    apiVersion,
    canViewFuel: showFuel,
    canManageFuelLogging,
    fuelLogging: v?.fuel_logging,
    fillUpCount: fillUpsQuery.data?.summary.count ?? 0,
  });
  const showInspectionsRow = shouldShowInspectionsEntry({
    apiVersion,
    canViewInspections: showInspections,
    canManageInspectionTracking,
    inspectionTracking: v?.inspection_tracking,
    inspectionCount: inspectionsQuery.data?.length ?? 0,
  });
  const canIncludePhotoInPdf =
    apiVersion >= HISTORY_PDF_PHOTO_MIN_API_VERSION && Boolean(v?.avatar_url);
  const canViewCosts = canSeeArea(user, 'costs.view');
  const canUseSale = apiVersion >= VEHICLE_SALE_MIN_API_VERSION && canEditVehicle;
  const canUseHandover = apiVersion >= HANDOVER_MIN_API_VERSION && canExport;
  const sale = v?.sale ?? null;
  const saleSummary = sale
    ? formatSaleSummary(sale, { unit, canViewCosts, fmt, t })
    : null;
  const showStatusSection = Boolean(v && (canUseSale || (v.archived && canEditVehicle)));

  const handleUnarchive = async () => {
    if (!v || isOffline || unarchiveVehicle.isPending) return;
    setUnarchiveError(null);
    try {
      await unarchiveVehicle.mutateAsync();
    } catch (err) {
      setUnarchiveError(translateError(err));
    }
  };

  const handleExport = async (format: ExportFormat) => {
    if (!v || !serverUrl || !token || isOffline) return;
    setExportError(null);
    setExporting(format);
    try {
      await exportVehicleHistory({
        serverUrl,
        token,
        userAgent,
        vehicleId: v.id,
        vehicleSlug: slugifyVehicleName(vehicleTitle(v)),
        format,
        includePhoto: canIncludePhotoInPdf && includePhoto,
        apiVersion,
        language: i18n.language,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'SHARING_UNAVAILABLE') {
        setExportError(t('write.export.sharingUnavailable'));
      } else {
        setExportError(translateError(err));
      }
    } finally {
      setExporting(null);
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={vehicleQuery.isRefetching}
          onRefresh={() => void vehicleQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title }} />
      <OfflineBanner onRetry={() => void vehicleQuery.refetch()} />

      {vehicleQuery.isError && !v ? (
        <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
      ) : null}

      {v ? (
        <>
          <Card style={styles.heroCard}>
            <View style={styles.heroRow}>
              {v.avatar_url ? (
                <AuthenticatedImage
                  path={v.avatar_url}
                  style={styles.avatar}
                  accessibilityLabel={title}
                />
              ) : null}
              <View style={styles.heroMeta}>
                <Text style={styles.title}>{title}</Text>
                {v.license_plate ? (
                  <Text style={styles.plate}>{v.license_plate}</Text>
                ) : null}
                <View style={styles.badgeRow}>
                  {v.archived ? (
                    <Badge
                      label={sale ? t('vehicles.soldBadge') : t('vehicles.archivedBadge')}
                      tone={sale ? 'success' : 'neutral'}
                    />
                  ) : null}
                  {v.shared_by ? (
                    <Badge
                      label={t('vehicles.sharedBy', { name: v.shared_by.display_name })}
                      tone="info"
                    />
                  ) : null}
                </View>
              </View>
            </View>

            {saleSummary ? (
              <View style={styles.saleBanner} testID="vehicle-sale-summary">
                <Text style={styles.saleSummaryText}>{saleSummary}</Text>
              </View>
            ) : null}

            {v.has_odometer ? (
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>{t('vehicles.odometer')}</Text>
                <Text style={styles.metricValue}>
                  {fmt.distance(v.current_odometer_km, unit)}
                </Text>
              </View>
            ) : null}

            {v.hour_meters.length > 0 ? (
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>{t('vehicles.hourMeters')}</Text>
                {v.hour_meters.map((hm) => (
                  <Text key={hm.id} style={styles.metricValue}>
                    {hm.name}: {fmt.hours(hm.current_hours)}
                  </Text>
                ))}
              </View>
            ) : null}

            {(v.has_odometer && canEditVehicle) ||
            (v.hour_meters.length > 0 && canEditVehicle) ||
            hasUserPermission(user, 'service_logs.write', v) ? (
              <View style={styles.quickActions}>
                {v.has_odometer && canEditVehicle ? (
                  <Button
                    label={t('write.odometer.button')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={() =>
                      router.push({
                        pathname: '/vehicles/[id]/odometer',
                        params: { id: String(v.id) },
                      })
                    }
                    style={styles.quickActionBtn}
                    testID="vehicle-update-odometer-button"
                  />
                ) : null}
                {v.hour_meters.length > 0 && canEditVehicle ? (
                  <Button
                    label={t('write.hours.button')}
                    variant="secondary"
                    disabled={isOffline}
                    onPress={() =>
                      router.push({
                        pathname: '/vehicles/[id]/hours',
                        params: { id: String(v.id) },
                      })
                    }
                    style={styles.quickActionBtn}
                    testID="vehicle-update-hours-button"
                  />
                ) : null}
                {hasUserPermission(user, 'service_logs.write', v) ? (
                  <Button
                    label={t('write.serviceLog.addButton')}
                    disabled={isOffline}
                    onPress={() =>
                      router.push({
                        pathname: '/service-logs/new',
                        params: { vehicleId: String(v.id) },
                      })
                    }
                    style={styles.quickActionBtn}
                    testID="vehicle-log-service-button"
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('vehicles.sectionsTitle')}</Text>
            <Card style={styles.listCard}>
              <ListRow
                title={t('vehicles.specSheet')}
                subtitle={t('vehicles.specSheetSubtitle')}
                onPress={() =>
                  router.push({
                    pathname: '/vehicles/[id]/specs',
                    params: { id: String(v.id) },
                  })
                }
              />
              {showLogbook ? (
                <ListRow
                  title={t('vehicles.logbook')}
                  subtitle={t('vehicles.logbookSubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/logbook',
                      params: { id: String(v.id) },
                    })
                  }
                />
              ) : null}
              {apiVersion >= 27 && showTyres ? (
                <ListRow
                  title={t('vehicles.tyres')}
                  subtitle={t('vehicles.tyresSubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/tyres',
                      params: { id: String(v.id) },
                    })
                  }
                />
              ) : null}
              {showFuelRow ? (
                <ListRow
                  title={t('vehicles.fuelLog')}
                  subtitle={
                    v.fuel_logging
                      ? t('vehicles.fuelLogSubtitle')
                      : t('vehicles.fuelLogSubtitleOff')
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/fuel',
                      params: { id: String(v.id) },
                    })
                  }
                  testID="vehicle-fuel-row"
                />
              ) : null}
              {apiVersion >= 15 && showAccessories ? (
                <ListRow
                  title={t('vehicles.accessories')}
                  subtitle={t('vehicles.accessoriesSubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/accessories',
                      params: { id: String(v.id) },
                    })
                  }
                />
              ) : null}
              {apiVersion >= 34 && showLibrary ? (
                <ListRow
                  title={t('vehicles.library')}
                  subtitle={t('vehicles.librarySubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/library',
                      params: { vehicleId: String(v.id) },
                    })
                  }
                  testID="vehicle-library-row"
                />
              ) : null}
              {apiVersion >= CONDITION_REPORTS_MIN_API_VERSION && showCondition ? (
                <ListRow
                  title={t('vehicles.conditionReports')}
                  subtitle={t('vehicles.conditionReportsSubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/condition',
                      params: { id: String(v.id) },
                    })
                  }
                  testID="vehicle-condition-row"
                />
              ) : null}
              {apiVersion >= DAMAGE_MAP_MIN_API_VERSION && showCondition ? (
                <ListRow
                  title={t('vehicles.damageMap')}
                  subtitle={t('vehicles.damageMapSubtitle')}
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/damage-map',
                      params: { id: String(v.id) },
                    })
                  }
                  testID="vehicle-damage-map-row"
                />
              ) : null}
              {showInspectionsRow ? (
                <ListRow
                  title={t('vehicles.inspections')}
                  subtitle={
                    v.inspection_tracking
                      ? t('vehicles.inspectionsSubtitle')
                      : t('vehicles.inspectionsSubtitleOff')
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/inspections',
                      params: { id: String(v.id) },
                    })
                  }
                  testID="vehicle-inspections-row"
                />
              ) : null}
              {showReminders ? (
                <ListRow
                  title={t('vehicles.reminders')}
                  subtitle={t('vehicles.remindersSubtitle', {
                    overdue: v.reminder_counts.overdue,
                    dueSoon: v.reminder_counts.due_soon,
                  })}
                  trailing={
                    v.reminder_counts.overdue > 0 ? (
                      <Badge
                        label={String(v.reminder_counts.overdue)}
                        tone="danger"
                      />
                    ) : v.reminder_counts.due_soon > 0 ? (
                      <Badge
                        label={String(v.reminder_counts.due_soon)}
                        tone="warning"
                      />
                    ) : undefined
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/vehicles/[id]/reminders',
                      params: { id: String(v.id) },
                    })
                  }
                />
              ) : null}
              {showRepairs ? (
                <ListRow
                  title={t('vehicles.repairs')}
                  subtitle={t('vehicles.repairsSubtitle')}
                  onPress={() => router.push('/(tabs)/repairs')}
                />
              ) : null}
            </Card>
          </View>

          <Card style={styles.listCard}>
            {v.vin ? <ListRow title={t('vehicles.vin')} subtitle={v.vin} /> : null}
            {v.engine_code ? (
              <ListRow title={t('vehicles.engineCode')} subtitle={v.engine_code} />
            ) : null}
            {v.chassis_code ? (
              <ListRow title={t('vehicles.chassisCode')} subtitle={v.chassis_code} />
            ) : null}
            {v.fuel_type ? (
              <ListRow
                title={t('vehicles.fuelType')}
                subtitle={fuelTypeLabel(v.fuel_type, t)}
              />
            ) : null}
            {v.displacement_cc !== null ? (
              <ListRow
                title={t('vehicles.displacement')}
                subtitle={fmt.displacement(v.displacement_cc)}
              />
            ) : null}
            {watts !== null ? (
              <ListRow title={t('vehicles.power')} subtitle={fmt.power(watts)} />
            ) : null}
          </Card>

          {canExport ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('write.export.sectionTitle')}</Text>
              <Card style={styles.exportCard}>
                {exportError ? (
                  <Text style={styles.errorText} accessibilityRole="alert">
                    {exportError}
                  </Text>
                ) : null}
                {canIncludePhotoInPdf ? (
                  <View style={styles.exportToggleRow}>
                    <Text style={styles.exportToggleLabel}>
                      {t('write.export.includePhoto')}
                    </Text>
                    <Switch
                      value={includePhoto}
                      onValueChange={setIncludePhoto}
                      disabled={isOffline || exporting !== null}
                      trackColor={{ false: colors.border, true: colors.accent }}
                      thumbColor={colors.text}
                      accessibilityLabel={t('write.export.includePhoto')}
                      testID="vehicle-export-include-photo-switch"
                    />
                  </View>
                ) : null}
                <View style={styles.exportRow}>
                  {apiVersion >= 19 ? (
                    <Button
                      label={
                        exporting === 'pdf' ? t('write.export.exporting') : t('write.export.pdf')
                      }
                      variant="secondary"
                      loading={exporting === 'pdf'}
                      disabled={isOffline || exporting !== null}
                      onPress={() => void handleExport('pdf')}
                      style={styles.quickActionBtn}
                      testID="vehicle-export-pdf-button"
                    />
                  ) : null}
                  <Button
                    label={
                      exporting === 'csv' ? t('write.export.exporting') : t('write.export.csv')
                    }
                    variant="secondary"
                    loading={exporting === 'csv'}
                    disabled={isOffline || exporting !== null}
                    onPress={() => void handleExport('csv')}
                    style={styles.quickActionBtn}
                    testID="vehicle-export-csv-button"
                  />
                  <Button
                    label={
                      exporting === 'json' ? t('write.export.exporting') : t('write.export.json')
                    }
                    variant="secondary"
                    loading={exporting === 'json'}
                    disabled={isOffline || exporting !== null}
                    onPress={() => void handleExport('json')}
                    style={styles.quickActionBtn}
                    testID="vehicle-export-json-button"
                  />
                </View>
                {canUseHandover ? (
                  <Button
                    label={t('vehicles.handover.open')}
                    variant="secondary"
                    disabled={isOffline || exporting !== null}
                    onPress={() =>
                      router.push({
                        pathname: '/vehicles/[id]/handover',
                        params: { id: String(v.id) },
                      })
                    }
                    testID="vehicle-handover-button"
                  />
                ) : null}
              </Card>
            </View>
          ) : null}

          {showStatusSection ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('vehicles.sale.sectionTitle')}</Text>
              <Card style={styles.exportCard}>
                {saleSummary ? (
                  <Text style={styles.saleSummaryText}>{saleSummary}</Text>
                ) : null}
                <Text style={styles.statusHint}>
                  {sale ? t('vehicles.sale.restoreHint') : t('vehicles.sale.hint')}
                </Text>
                {unarchiveError ? (
                  <Text style={styles.errorText} accessibilityRole="alert">
                    {unarchiveError}
                  </Text>
                ) : null}
                <View style={styles.exportRow}>
                  {canUseSale ? (
                    <Button
                      label={sale ? t('vehicles.sale.correct') : t('vehicles.sale.markSold')}
                      variant="secondary"
                      disabled={isOffline || unarchiveVehicle.isPending}
                      onPress={() =>
                        router.push({
                          pathname: '/vehicles/[id]/sale',
                          params: { id: String(v.id) },
                        })
                      }
                      style={styles.quickActionBtn}
                      testID="vehicle-sale-button"
                    />
                  ) : null}
                  {v.archived && canEditVehicle ? (
                    <Button
                      label={t('vehicles.actions.unarchive')}
                      variant="secondary"
                      loading={unarchiveVehicle.isPending}
                      disabled={isOffline || unarchiveVehicle.isPending}
                      onPress={() => void handleUnarchive()}
                      style={styles.quickActionBtn}
                      testID="vehicle-unarchive-button"
                    />
                  ) : null}
                </View>
              </Card>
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
    gap: spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
  },
  heroMeta: {
    flex: 1,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  plate: {
    ...typography.bodyStrong,
    color: colors.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  saleBanner: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  saleSummaryText: {
    ...typography.bodyStrong,
    color: colors.success,
  },
  statusHint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metricBlock: {
    gap: 2,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  metricLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metricValue: {
    ...typography.metric,
    color: colors.text,
  },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  quickActionBtn: {
    flex: 1,
    minWidth: 120,
  },
  exportCard: {
    gap: spacing.sm,
  },
  exportToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    gap: spacing.md,
  },
  exportToggleLabel: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  exportRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
