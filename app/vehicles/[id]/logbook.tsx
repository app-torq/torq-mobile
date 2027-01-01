import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useServiceCategories, useServiceLogs, useVehicle } from '@/features/read/hooks';
import { serviceLogCategoryLabels } from '@/features/read/labels';
import { axleLabel } from '@/features/write/serviceItemDefaults';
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
} from '@/theme';

export default function VehicleLogbookScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const allowed = canSeeArea(user, 'service_logs.view');
  const vehicleQuery = useVehicle(vehicleId);
  const logsQuery = useServiceLogs(vehicleId);
  const categoriesQuery = useServiceCategories();

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: t('logbook.title') }} />
        <EmptyState title={t('logbook.noAccess')} />
      </View>
    );
  }

  if (logsQuery.isPending && !logsQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('logbook.title') }} />
        <LoadingState />
      </View>
    );
  }

  const unit = vehicleDistanceUnit(vehicleQuery.data);
  const items = logsQuery.data?.items ?? [];

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={logsQuery.isRefetching}
          onRefresh={() => void logsQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('logbook.title') }} />
      <OfflineBanner onRetry={() => void logsQuery.refetch()} />

      {hasUserPermission(user, 'service_logs.write', vehicleQuery.data) ? (
        <Button
          label={t('write.serviceLog.addButton')}
          disabled={isOffline}
          onPress={() =>
            router.push({
              pathname: '/service-logs/new',
              params: { vehicleId: String(vehicleId) },
            })
          }
          testID="logbook-add-service-button"
        />
      ) : null}

      {logsQuery.isError && !logsQuery.data ? (
        <ErrorState error={logsQuery.error} onRetry={() => void logsQuery.refetch()} />
      ) : null}

      {logsQuery.data ? (
        items.length === 0 ? (
          <EmptyState
            title={t('logbook.emptyTitle')}
            subtitle={t('logbook.emptySubtitle')}
          />
        ) : (
          <Card style={styles.listCard}>
            {items.map((log) => {
              const catNames = serviceLogCategoryLabels(
                log.items,
                categoriesQuery.data,
                t,
                axleLabel,
              );
              const title =
                catNames.length > 0
                  ? catNames.join(', ')
                  : t('logbook.itemCount', { count: log.items.length });
              const subParts = [
                fmt.date(log.service_date),
                log.odometer_recorded ? fmt.distance(log.odometer_km, unit) : null,
              ].filter(Boolean);

              return (
                <ListRow
                  key={log.id}
                  title={title}
                  subtitle={subParts.join(' · ')}
                  trailing={
                    log.total_cents > 0 ? (
                      <Badge label={fmt.money(log.total_cents)} tone="neutral" />
                    ) : undefined
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/service-logs/[id]',
                      params: { id: String(log.id) },
                    })
                  }
                />
              );
            })}
          </Card>
        )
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
    gap: spacing.lg,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
