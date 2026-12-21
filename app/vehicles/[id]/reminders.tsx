import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  INSPECTIONS_MIN_API_VERSION,
  isInspectionManagedReminder,
} from '@/features/inspections/helpers';
import { useReminders, useVehicle } from '@/features/read/hooks';
import { reminderStateLabel, reminderStateTone } from '@/features/read/labels';
import { ServicePlanCard } from '@/features/reminders/ServicePlanCard';
import {
  todayIsoDate,
  useMarkReminderDone,
  usePauseReminder,
  useResumeReminder,
} from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  getNotificationPermissionState,
  loadNotificationPrefs,
  requestNotificationPermission,
  saveNotificationPrefs,
} from '@/notifications';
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
  typography,
} from '@/theme';

export default function VehicleRemindersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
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
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function checkPrompt() {
      const [prefs, perm] = await Promise.all([
        loadNotificationPrefs(),
        getNotificationPermissionState(),
      ]);
      if (cancelled) return;
      if (!prefs.prompted && perm === 'undetermined') {
        setShowNotifPrompt(true);
      }
    }
    void checkPrompt();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleEnableNotifications = async () => {
    const prefs = await loadNotificationPrefs();
    const result = await requestNotificationPermission();
    await saveNotificationPrefs({
      ...prefs,
      prompted: true,
      enabled: result === 'granted',
    });
    setShowNotifPrompt(false);
  };

  const handleDismissNotifications = async () => {
    const prefs = await loadNotificationPrefs();
    await saveNotificationPrefs({ ...prefs, prompted: true });
    setShowNotifPrompt(false);
  };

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
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const canWrite = hasUserPermission(user, 'reminders.write', v);
  const canOpenInspections =
    apiVersion >= INSPECTIONS_MIN_API_VERSION && canSeeArea(user, 'inspections.view');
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
    <ScreenScrollView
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

      {showNotifPrompt ? (
        <Card style={styles.promptCard}>
          <Text style={styles.promptTitle}>{t('notifications.promptTitle')}</Text>
          <Text style={styles.promptBody}>{t('notifications.promptBody')}</Text>
          <View style={styles.promptActions}>
            <Button
              label={t('notifications.promptEnable')}
              onPress={() => void handleEnableNotifications()}
              style={styles.actionBtn}
            />
            <Button
              label={t('notifications.promptLater')}
              variant="ghost"
              onPress={() => void handleDismissNotifications()}
              style={styles.actionBtn}
            />
          </View>
        </Card>
      ) : null}

      {actionError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </Card>
      ) : null}

      {remindersQuery.isError && !remindersQuery.data ? (
        <ErrorState error={remindersQuery.error} onRetry={() => void remindersQuery.refetch()} />
      ) : null}

      <ServicePlanCard vehicleId={vehicleId} unit={unit} />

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

              const inspectionManaged = isInspectionManagedReminder(rem);

              return (
                <Card key={rem.id} style={styles.card} testID={`reminder-card-${rem.id}`}>
                  <ListRow
                    title={rem.title}
                    subtitle={parts.join(' · ')}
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
                    style={styles.row}
                  />
                  {canWrite || (inspectionManaged && canOpenInspections) ? (
                    <View style={styles.actions}>
                      {inspectionManaged ? (
                        canOpenInspections ? (
                          <Button
                            label={t('reminders.recordInspection')}
                            variant="secondary"
                            onPress={() =>
                              router.push({
                                pathname: '/vehicles/[id]/inspections',
                                params: { id: String(vehicleId) },
                              })
                            }
                            style={styles.actionBtn}
                            testID={`reminder-record-inspection-${rem.id}`}
                          />
                        ) : null
                      ) : canWrite && !rem.paused ? (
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
                          testID={`reminder-mark-done-${rem.id}`}
                        />
                      ) : null}
                      {canWrite ? (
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
                          testID={`reminder-toggle-pause-${rem.id}`}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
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
  trailingBadges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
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
  promptCard: {
    gap: spacing.sm,
    borderColor: colors.info,
    backgroundColor: colors.infoSurface,
  },
  promptTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  promptBody: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  promptActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
