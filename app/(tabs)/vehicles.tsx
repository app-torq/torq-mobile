import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useVehicles } from '@/features/read/hooks';
import { useFormatter, vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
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
  spacing,
  typography,
} from '@/theme';

export default function VehiclesTabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const fmt = useFormatter();
  const [showArchived, setShowArchived] = useState(false);

  const vehiclesQuery = useVehicles();

  if (vehiclesQuery.isPending && !vehiclesQuery.data) {
    return (
      <View style={styles.screen}>
        <LoadingState />
      </View>
    );
  }

  const allVehicles = vehiclesQuery.data ?? [];
  const active = allVehicles.filter((v) => !v.archived);
  const archived = allVehicles.filter((v) => v.archived);

  const renderRow = (v: (typeof allVehicles)[number]) => {
    const unit = vehicleDistanceUnit(v);
    const reading = v.has_odometer
      ? fmt.distance(v.current_odometer_km, unit)
      : v.hour_meters[0]
        ? fmt.hours(v.hour_meters[0].current_hours)
        : '—';
    const subParts = [reading, v.license_plate, v.engine_code || null].filter(Boolean);
    const overdue = v.reminder_counts.overdue;
    const dueSoon = v.reminder_counts.due_soon;

    return (
      <ListRow
        key={v.id}
        title={vehicleTitle(v)}
        subtitle={subParts.join(' · ')}
        trailing={
          v.archived ? (
            v.sale ? (
              <Badge label={t('vehicles.soldBadge')} tone="success" />
            ) : (
              <Badge label={t('vehicles.archivedBadge')} tone="neutral" />
            )
          ) : overdue > 0 ? (
            <Badge label={t('vehicles.overdueCount', { count: overdue })} tone="danger" />
          ) : dueSoon > 0 ? (
            <Badge label={t('vehicles.dueSoonCount', { count: dueSoon })} tone="warning" />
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
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={vehiclesQuery.isRefetching}
          onRefresh={() => void vehiclesQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <OfflineBanner onRetry={() => void vehiclesQuery.refetch()} />

      {vehiclesQuery.isError && !vehiclesQuery.data ? (
        <ErrorState error={vehiclesQuery.error} onRetry={() => void vehiclesQuery.refetch()} />
      ) : null}

      {vehiclesQuery.data ? (
        active.length === 0 && archived.length === 0 ? (
          <EmptyState
            title={t('vehicles.emptyTitle')}
            subtitle={t('vehicles.emptySubtitle')}
          />
        ) : (
          <>
            {active.length > 0 ? (
              <Card style={styles.listCard}>{active.map(renderRow)}</Card>
            ) : null}

            {archived.length > 0 ? (
              <View style={styles.section}>
                <Button
                  label={
                    showArchived
                      ? t('vehicles.hideArchived')
                      : t('vehicles.showArchived', { count: archived.length })
                  }
                  variant="ghost"
                  onPress={() => setShowArchived((prev) => !prev)}
                />
                {showArchived ? (
                  <>
                    <Text style={styles.sectionTitle}>{t('vehicles.archivedSection')}</Text>
                    <Card style={styles.listCard}>{archived.map(renderRow)}</Card>
                  </>
                ) : null}
              </View>
            ) : null}
          </>
        )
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
    gap: spacing.lg,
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
