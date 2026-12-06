import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { useReminders, useVehicle } from '@/features/read/hooks';
import { reminderStateLabel, reminderStateTone } from '@/features/read/labels';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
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
} from '@/theme';

export default function VehicleRemindersScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const allowed = canSeeArea(user, 'reminders.view');
  const vehicleQuery = useVehicle(vehicleId);
  const remindersQuery = useReminders(vehicleId);

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: t('reminders.title') }} />
        <EmptyState title={t('reminders.noAccess')} />
      </View>
    );
  }

  if (remindersQuery.isPending && !remindersQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('reminders.title') }} />
        <LoadingState />
      </View>
    );
  }

  const unit = vehicleDistanceUnit(vehicleQuery.data);
  const reminders = remindersQuery.data ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={remindersQuery.isRefetching}
          onRefresh={() => void remindersQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('reminders.title') }} />
      <OfflineBanner onRetry={() => void remindersQuery.refetch()} />

      {remindersQuery.isError && !remindersQuery.data ? (
        <ErrorState error={remindersQuery.error} onRetry={() => void remindersQuery.refetch()} />
      ) : null}

      {remindersQuery.data ? (
        reminders.length === 0 ? (
          <EmptyState
            title={t('reminders.emptyTitle')}
            subtitle={t('reminders.emptySubtitle')}
          />
        ) : (
          <Card style={styles.listCard}>
            {reminders.map((rem) => {
              const parts: string[] = [];
              if (rem.next_due_date) {
                parts.push(fmt.date(rem.next_due_date));
              }
              if (rem.remaining_days !== null) {
                parts.push(
                  rem.remaining_days < 0
                    ? t('reminders.overdueDays', { days: Math.abs(rem.remaining_days) })
                    : t('reminders.inDays', { days: rem.remaining_days }),
                );
              }
              if (rem.next_due_km !== null) {
                parts.push(fmt.distance(rem.next_due_km, unit));
              }
              if (rem.next_due_hours !== null) {
                parts.push(fmt.hours(rem.next_due_hours));
              }

              return (
                <ListRow
                  key={rem.id}
                  title={rem.title}
                  subtitle={parts.join(' · ')}
                  trailing={
                    <Badge
                      label={reminderStateLabel(rem.state, rem.paused, t)}
                      tone={reminderStateTone(rem.state, rem.paused)}
                    />
                  }
                />
              );
            })}
          </Card>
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
