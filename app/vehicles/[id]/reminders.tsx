import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useReminders, useVehicle } from '@/features/read/hooks';
import { reminderStateLabel, reminderStateTone } from '@/features/read/labels';
import {
  todayIsoDate,
  useMarkReminderDone,
  usePauseReminder,
  useResumeReminder,
} from '@/features/write/mutations';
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
  spacing,
  typography,
} from '@/theme';

export default function VehicleRemindersScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const allowed = canSeeArea(user, 'reminders.view');
  const vehicleQuery = useVehicle(vehicleId);
  const remindersQuery = useReminders(vehicleId);
  const markDone = useMarkReminderDone(vehicleId);
  const pauseRem = usePauseReminder(vehicleId);
  const resumeRem = useResumeReminder(vehicleId);
  const [actionError, setActionError] = useState<string | null>(null);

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

  const v = vehicleQuery.data;
  const canWrite = hasUserPermission(user, 'reminders.write', v);
  const unit = vehicleDistanceUnit(v);
  const reminders = remindersQuery.data ?? [];
  const busy = markDone.isPending || pauseRem.isPending || resumeRem.isPending;

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(translateError(err));
    }
  };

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

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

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
          <View style={styles.list}>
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
                <Card key={rem.id} style={styles.card}>
                  <ListRow
                    title={rem.title}
                    subtitle={parts.join(' · ')}
                    trailing={
                      <Badge
                        label={reminderStateLabel(rem.state, rem.paused, t)}
                        tone={reminderStateTone(rem.state, rem.paused)}
                      />
                    }
                    style={styles.row}
                  />
                  {canWrite ? (
                    <View style={styles.actions}>
                      {!rem.paused ? (
                        <Button
                          label={t('write.reminders.markDone')}
                          variant="secondary"
                          disabled={isOffline || busy}
                          onPress={() =>
                            void runAction(() =>
                              markDone.mutateAsync({
                                reminderId: rem.id,
                                done_on: todayIsoDate(),
                                odometer_km: v?.has_odometer ? v.current_odometer_km : null,
                              }),
                            )
                          }
                          style={styles.actionBtn}
                        />
                      ) : null}
                      <Button
                        label={
                          rem.paused
                            ? t('write.reminders.resume')
                            : t('write.reminders.pause')
                        }
                        variant="ghost"
                        disabled={isOffline || busy}
                        onPress={() =>
                          void runAction(() =>
                            rem.paused
                              ? resumeRem.mutateAsync(rem.id)
                              : pauseRem.mutateAsync(rem.id),
                          )
                        }
                        style={styles.actionBtn}
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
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
  list: {
    gap: spacing.md,
  },
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: spacing.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
});
