import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { isInspectionManagedReminder } from '@/features/inspections/helpers';
import { useDashboard } from '@/features/read/hooks';
import {
  reminderStateLabel,
  reminderStateTone,
  repairStatusLabel,
  repairStatusTone,
} from '@/features/read/labels';
import { useFormatter, vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
  Card,
  colors,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  spacing,
  typography,
} from '@/theme';

export default function TodayTabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const fmt = useFormatter();

  const dashboard = useDashboard();
  const showReminders = canSeeArea(user, 'reminders.view');
  const showRepairs = canSeeArea(user, 'repairs.view');

  const vehiclesById = new Map((dashboard.data?.vehicles ?? []).map((v) => [v.id, v]));

  if (dashboard.isPending && !dashboard.data) {
    return (
      <View style={styles.screen}>
        <LoadingState />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={dashboard.isRefetching}
          onRefresh={() => void dashboard.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <OfflineBanner onRetry={() => void dashboard.refetch()} />

      {dashboard.isError && !dashboard.data ? (
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      ) : null}

      {dashboard.data ? (
        <>
          {showReminders ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('today.attentionSection')}</Text>
              {dashboard.data.attention.length === 0 ? (
                <Card>
                  <Text style={styles.muted}>{t('today.noAttention')}</Text>
                </Card>
              ) : (
                <Card style={styles.listCard}>
                  {dashboard.data.attention.map((rem) => {
                    const vehicle = vehiclesById.get(rem.vehicle_id);
                    const unit = vehicleDistanceUnit(vehicle);
                    const subtitleParts: string[] = [];
                    if (vehicle) subtitleParts.push(vehicleTitle(vehicle));
                    if (rem.next_due_date) subtitleParts.push(fmt.date(rem.next_due_date));
                    if (rem.remaining_km !== null) {
                      subtitleParts.push(
                        rem.remaining_km < 0
                          ? t('reminders.overdueDistance', {
                              distance: fmt.distance(Math.abs(rem.remaining_km), unit),
                            })
                          : t('reminders.inDistance', {
                              distance: fmt.distance(rem.remaining_km, unit),
                            }),
                      );
                    }
                    const inspectionManaged = isInspectionManagedReminder(rem);
                    return (
                      <ListRow
                        key={rem.id}
                        title={rem.title}
                        subtitle={subtitleParts.join(' · ')}
                        trailing={
                          <View style={styles.trailingBadges}>
                            {inspectionManaged ? (
                              <Badge
                                label={t('reminders.inspectionManaged')}
                                tone="info"
                              />
                            ) : null}
                            <Badge
                              label={reminderStateLabel(rem.state, rem.paused, t)}
                              tone={reminderStateTone(rem.state, rem.paused)}
                            />
                          </View>
                        }
                        onPress={() =>
                          router.push({
                            pathname: '/vehicles/[id]/reminders',
                            params: { id: String(rem.vehicle_id) },
                          })
                        }
                      />
                    );
                  })}
                </Card>
              )}
            </View>
          ) : null}

          {showRepairs ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('today.openRepairsSection')}</Text>
              {dashboard.data.open_repairs.length === 0 ? (
                <Card>
                  <Text style={styles.muted}>{t('today.noOpenRepairs')}</Text>
                </Card>
              ) : (
                <Card style={styles.listCard}>
                  {dashboard.data.open_repairs.map((rep) => {
                    const vehicle = vehiclesById.get(rep.vehicle_id);
                    return (
                      <ListRow
                        key={rep.id}
                        title={rep.title}
                        subtitle={vehicle ? vehicleTitle(vehicle) : undefined}
                        trailing={
                          <Badge
                            label={repairStatusLabel(rep.status, t)}
                            tone={repairStatusTone(rep.status)}
                          />
                        }
                        onPress={() =>
                          router.push({
                            pathname: '/repairs/[id]',
                            params: { id: String(rep.id) },
                          })
                        }
                      />
                    );
                  })}
                </Card>
              )}
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('today.vehiclesSection')}</Text>
            {dashboard.data.vehicles.length === 0 ? (
              <EmptyState
                title={t('today.noVehicles')}
                subtitle={t('today.noVehiclesSubtitle')}
              />
            ) : (
              <Card style={styles.listCard}>
                {dashboard.data.vehicles.map((v) => {
                  const unit = vehicleDistanceUnit(v);
                  const meter = v.has_odometer
                    ? fmt.distance(v.current_odometer_km, unit)
                    : v.hour_meters[0]
                      ? fmt.hours(v.hour_meters[0].current_hours)
                      : '—';
                  const overdue = v.reminder_counts.overdue;
                  const dueSoon = v.reminder_counts.due_soon;
                  return (
                    <ListRow
                      key={v.id}
                      title={vehicleTitle(v)}
                      subtitle={[meter, v.license_plate].filter(Boolean).join(' · ')}
                      trailing={
                        overdue > 0 ? (
                          <Badge
                            label={t('vehicles.overdueCount', { count: overdue })}
                            tone="danger"
                          />
                        ) : dueSoon > 0 ? (
                          <Badge
                            label={t('vehicles.dueSoonCount', { count: dueSoon })}
                            tone="warning"
                          />
                        ) : undefined
                      }
                      onPress={() =>
                        router.push({
                          pathname: '/vehicles/[id]',
                          params: { id: String(v.id) },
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
  trailingBadges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
