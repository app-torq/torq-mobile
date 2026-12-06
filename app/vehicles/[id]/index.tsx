import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useOffline } from '@/api/OfflineContext';
import { useVehicle } from '@/features/read/hooks';
import { fuelTypeLabel } from '@/features/read/labels';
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
  spacing,
  typography,
} from '@/theme';

export default function VehicleOverviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const v = vehicleQuery.data;

  const showLogbook = canSeeArea(user, 'service_logs.view');
  const showReminders = canSeeArea(user, 'reminders.view');
  const showRepairs = canSeeArea(user, 'repairs.view');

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

  return (
    <ScrollView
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
                {v.shared_by ? (
                  <Badge
                    label={t('vehicles.sharedBy', { name: v.shared_by.display_name })}
                    tone="info"
                  />
                ) : null}
              </View>
            </View>

            {v.has_odometer ? (
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>{t('vehicles.odometer')}</Text>
                <Text style={styles.metricValue}>
                  {fmt.distance(v.current_odometer_km, unit)}
                </Text>
              </View>
            ) : v.hour_meters.length > 0 ? (
              <View style={styles.metricBlock}>
                <Text style={styles.metricLabel}>{t('vehicles.hourMeters')}</Text>
                {v.hour_meters.map((hm) => (
                  <Text key={hm.id} style={styles.metricValue}>
                    {hm.name}: {fmt.hours(hm.current_hours)}
                  </Text>
                ))}
              </View>
            ) : null}

            {(v.has_odometer && hasUserPermission(user, 'vehicles.edit', v)) ||
            hasUserPermission(user, 'service_logs.write', v) ? (
              <View style={styles.quickActions}>
                {v.has_odometer && hasUserPermission(user, 'vehicles.edit', v) ? (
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
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  quickActionBtn: {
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
