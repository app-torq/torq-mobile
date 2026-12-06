import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { useAuth } from '@/auth';
import { useReminders, useVehicles } from '@/features/read/hooks';
import {
  cancelAllReminderNotifications,
  DEFAULT_NOTIFICATION_PREFS,
  getNotificationPermissionState,
  loadNotificationPrefs,
  type NotificationPrefs,
  type PermissionState,
  registerBackgroundReminderRefresh,
  requestNotificationPermission,
  saveNotificationPrefs,
  syncReminderNotifications,
  unregisterBackgroundReminderRefresh,
} from '@/notifications';
import { Button, Card, colors, ListRow, radius, spacing, touchTarget, typography } from '@/theme';

const LEAD_DAY_OPTIONS = [7, 14, 30] as const;

export default function SettingsTabScreen() {
  const { t } = useTranslation();
  const { user, serverUrl, instance, serverInfo, signOut, changeServer } = useAuth();
  const remindersQuery = useReminders();
  const vehiclesQuery = useVehicles();

  const [signingOut, setSigningOut] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [permState, setPermState] = useState<PermissionState>('undetermined');

  const serverVersion = instance?.version ?? serverInfo?.version ?? '—';
  const apiLevel = instance?.api_version ?? serverInfo?.api_version;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [prefs, perm] = await Promise.all([
        loadNotificationPrefs(),
        getNotificationPermissionState(),
      ]);
      if (cancelled) return;
      setNotifPrefs(prefs);
      setPermState(perm);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyNotifPrefs = async (next: NotificationPrefs, nextPerm: PermissionState) => {
    setNotifPrefs(next);
    setPermState(nextPerm);
    await saveNotificationPrefs(next);

    if (next.enabled && nextPerm === 'granted') {
      if (remindersQuery.data && vehiclesQuery.data) {
        await syncReminderNotifications(remindersQuery.data, vehiclesQuery.data, next);
      }
      await registerBackgroundReminderRefresh();
    } else {
      await cancelAllReminderNotifications();
      await unregisterBackgroundReminderRefresh();
    }
  };

  const handleToggleNotifications = async (value: boolean) => {
    if (value) {
      const perm =
        permState === 'granted' ? 'granted' : await requestNotificationPermission();
      await applyNotifPrefs(
        { ...notifPrefs, prompted: true, enabled: perm === 'granted' },
        perm,
      );
    } else {
      await applyNotifPrefs({ ...notifPrefs, enabled: false }, permState);
    }
  };

  const handleSelectLeadDays = async (days: number) => {
    await applyNotifPrefs({ ...notifPrefs, defaultLeadDays: days }, permState);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const isNotificationsActive = notifPrefs.enabled && permState === 'granted';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.accountSection')}</Text>
        <Card style={styles.listCard}>
          <ListRow title={t('settings.signedInAs')} subtitle={user?.display_name ?? '—'} />
          <ListRow title={t('settings.role')} subtitle={user?.role_name ?? user?.role ?? '—'} />
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.notificationsSection')}</Text>
        <Card style={styles.notifCard}>
          <View style={styles.switchRow}>
            <View style={styles.switchMeta}>
              <Text style={styles.rowTitle}>{t('settings.notificationsEnabled')}</Text>
              <Text style={styles.rowSubtitle}>{t('settings.notificationsEnabledHint')}</Text>
            </View>
            <Switch
              value={isNotificationsActive}
              onValueChange={(v) => void handleToggleNotifications(v)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.text}
              accessibilityLabel={t('settings.notificationsEnabled')}
              testID="settings-notifications-switch"
            />
          </View>

          {permState === 'denied' ? (
            <Text style={styles.warningText}>{t('settings.notificationsPermissionDenied')}</Text>
          ) : null}

          <View style={styles.leadBlock}>
            <Text style={styles.rowSubtitle}>{t('settings.notificationsLeadTime')}</Text>
            <View style={styles.chipRow}>
              {LEAD_DAY_OPTIONS.map((days) => {
                const selected = notifPrefs.defaultLeadDays === days;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => void handleSelectLeadDays(days)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {t('settings.notificationsLeadDays', { days })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.serverSection')}</Text>
        <Card style={styles.listCard}>
          <ListRow title={t('settings.serverAddress')} subtitle={serverUrl ?? '—'} />
          <ListRow title={t('settings.serverVersion')} subtitle={serverVersion} />
          <ListRow
            title={t('settings.apiLevel')}
            subtitle={apiLevel !== undefined ? String(apiLevel) : '—'}
          />
        </Card>
      </View>

      <View style={styles.actions}>
        <Button
          label={signingOut ? t('settings.signingOut') : t('settings.signOut')}
          variant="danger"
          loading={signingOut}
          onPress={() => void handleSignOut()}
          testID="settings-signout-button"
        />
        <Button
          label={t('settings.changeServer')}
          variant="secondary"
          disabled={signingOut}
          onPress={() => void changeServer()}
          testID="settings-change-server-button"
        />
      </View>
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
  notifCard: {
    gap: spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchMeta: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  rowSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  warningText: {
    ...typography.caption,
    color: colors.warning,
  },
  leadBlock: {
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.accentText,
    fontWeight: '600',
  },
  actions: {
    gap: spacing.sm,
  },
});
