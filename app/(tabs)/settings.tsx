import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canUsePasskeys, useAuth } from '@/auth';
import { useReminders, useVehicles } from '@/features/read/hooks';
import {
  canChangePassword,
  type PreferencesPatch,
  useUpdatePreferences,
} from '@/features/settings/hooks';
import {
  CATALAN_MIN_API_VERSION,
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
} from '@/i18n';
import { translateError } from '@/i18n/translateError';
import {
  FUEL_ECONOMY_UNITS,
  presetOf,
  UNIT_PRESETS,
  type UnitPreset,
} from '@/lib/units';
import { prefsFromUser } from '@/lib/useFormatter';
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
const DATE_FORMAT_OPTIONS = ['YYYY-MM-DD', 'DD.MM.YYYY', 'MM/DD/YYYY'] as const;
const UNIT_PRESET_OPTIONS: readonly UnitPreset[] = ['metric', 'us', 'uk'];

export default function SettingsTabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, serverUrl, instance, serverInfo, signOut, changeServer } = useAuth();
  const { isOffline } = useOffline();
  const remindersQuery = useReminders();
  const vehiclesQuery = useVehicles();
  const updatePreferences = useUpdatePreferences();

  const [signingOut, setSigningOut] = useState(false);
  const [prefError, setPrefError] = useState<string | null>(null);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [permState, setPermState] = useState<PermissionState>('undetermined');

  const serverVersion = instance?.version ?? serverInfo?.version ?? '—';
  const apiLevel = instance?.api_version ?? serverInfo?.api_version;
  const isDemo = Boolean(instance?.demo_mode ?? serverInfo?.demo_mode);
  const prefsDisabled = isDemo || isOffline || updatePreferences.isPending;
  const showChangePassword = canChangePassword(user, isDemo);
  const showPasskeys = !isDemo && canUsePasskeys({ apiVersion: apiLevel, serverUrl });
  const showWebDAV = !isDemo && (apiLevel ?? 0) >= 34 && Boolean(instance?.webdav);
  const showFuelEconomyUnit = (apiLevel ?? 0) >= 35;
  const languageOptions =
    apiLevel !== undefined && apiLevel < CATALAN_MIN_API_VERSION
      ? (['en', 'de'] as const)
      : SUPPORTED_LANGUAGES;

  const userPrefs = prefsFromUser(user);
  const activeUnitPreset = presetOf({
    distance_unit: userPrefs.distanceUnit ?? 'km',
    volume_unit: userPrefs.volumeUnit ?? 'l',
    torque_unit: userPrefs.torqueUnit ?? 'nm',
    pressure_unit: userPrefs.pressureUnit ?? 'bar',
    displacement_unit: userPrefs.displacementUnit ?? 'cc',
    power_unit: userPrefs.powerUnit ?? 'kw',
    length_unit: userPrefs.lengthUnit ?? 'mm',
  });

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

  const patchPrefs = async (patch: PreferencesPatch) => {
    if (prefsDisabled) return;
    setPrefError(null);
    try {
      await updatePreferences.mutateAsync(patch);
    } catch (err) {
      setPrefError(translateError(err));
    }
  };

  const handleSelectUnitPreset = async (preset: UnitPreset) => {
    await patchPrefs(UNIT_PRESETS[preset]);
  };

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
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('settings.accountSection')}
        </Text>
        <Card style={styles.listCard}>
          <ListRow title={t('settings.signedInAs')} subtitle={user?.display_name ?? '—'} />
          <ListRow title={t('settings.role')} subtitle={user?.role_name ?? user?.role ?? '—'} />
          {showChangePassword ? (
            <ListRow
              title={t('settings.changePassword')}
              subtitle={t('settings.changePasswordSubtitle')}
              onPress={() => router.push('/change-password')}
              testID="settings-change-password-row"
            />
          ) : null}
          {showPasskeys ? (
            <ListRow
              title={t('settings.passkeys')}
              subtitle={t('settings.passkeysSubtitle')}
              onPress={() => router.push('/passkeys')}
              testID="settings-passkeys-row"
            />
          ) : null}
          {showWebDAV && instance?.webdav ? (
            <ListRow
              title={instance.webdav.label}
              subtitle={t('settings.webdavSubtitle')}
              onPress={() => router.push('/webdav')}
              testID="settings-webdav-row"
            />
          ) : null}
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('settings.preferencesSection')}
        </Text>
        <Card style={styles.prefCard}>
          {isDemo ? (
            <Text style={styles.rowSubtitle}>{t('settings.preferencesDemoNotice')}</Text>
          ) : null}
          {prefError ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {prefError}
            </Text>
          ) : null}

          <View style={styles.prefGroup}>
            <Text style={styles.rowSubtitle}>{t('settings.language')}</Text>
            <View style={styles.chipRow}>
              {languageOptions.map((lang) => {
                const selected = user?.locale === lang;
                return (
                  <Pressable
                    key={lang}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: prefsDisabled }}
                    disabled={prefsDisabled}
                    onPress={() => void patchPrefs({ locale: lang })}
                    style={[styles.chip, selected && styles.chipActive]}
                    testID={`settings-language-${lang}`}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {LANGUAGE_LABELS[lang]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.prefGroup}>
            <Text style={styles.rowSubtitle}>{t('settings.dateFormat')}</Text>
            <View style={styles.chipRow}>
              {DATE_FORMAT_OPTIONS.map((df) => {
                const selected = userPrefs.dateFormat === df;
                return (
                  <Pressable
                    key={df}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: prefsDisabled }}
                    disabled={prefsDisabled}
                    onPress={() => void patchPrefs({ date_format: df })}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>{df}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.prefGroup}>
            <Text style={styles.rowSubtitle}>{t('settings.numberFormat')}</Text>
            <View style={styles.chipRow}>
              {(['point', 'comma'] as const).map((nf) => {
                const selected = userPrefs.numberFormat === nf;
                return (
                  <Pressable
                    key={nf}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: prefsDisabled }}
                    disabled={prefsDisabled}
                    onPress={() => void patchPrefs({ number_format: nf })}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {nf === 'comma' ? t('settings.numberComma') : t('settings.numberPoint')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.prefGroup}>
            <Text style={styles.rowSubtitle}>{t('settings.unitPreset')}</Text>
            <View style={styles.chipRow}>
              {UNIT_PRESET_OPTIONS.map((preset) => {
                const selected = activeUnitPreset === preset;
                const label =
                  preset === 'metric'
                    ? t('settings.presetMetric')
                    : preset === 'us'
                      ? t('settings.presetUs')
                      : t('settings.presetUk');
                return (
                  <Pressable
                    key={preset}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: prefsDisabled }}
                    disabled={prefsDisabled}
                    onPress={() => void handleSelectUnitPreset(preset)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {showFuelEconomyUnit ? (
            <View style={styles.prefGroup}>
              <Text style={styles.rowSubtitle}>{t('settings.fuelEconomyUnit')}</Text>
              <View style={styles.chipRow}>
                {FUEL_ECONOMY_UNITS.map((unit) => {
                  const selected = (userPrefs.fuelEconomyUnit ?? 'l_per_100km') === unit;
                  return (
                    <Pressable
                      key={unit}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled: prefsDisabled }}
                      disabled={prefsDisabled}
                      onPress={() => void patchPrefs({ fuel_economy_unit: unit })}
                      style={[styles.chip, selected && styles.chipActive]}
                      testID={`settings-fuel-economy-${unit}`}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {t(`settings.fuelEconomyOptions.${unit}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('settings.notificationsSection')}
        </Text>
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
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('settings.serverSection')}
        </Text>
        <Card style={styles.listCard}>
          <ListRow title={t('settings.serverAddress')} subtitle={serverUrl ?? '—'} />
          <ListRow title={t('settings.serverVersion')} subtitle={serverVersion} />
          <ListRow
            title={t('settings.apiLevel')}
            subtitle={apiLevel !== undefined ? String(apiLevel) : '—'}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('settings.aboutSection')}
        </Text>
        <Card style={styles.listCard}>
          <ListRow
            title={t('settings.aboutAndLicenses')}
            subtitle={t('settings.aboutSubtitle')}
            onPress={() => router.push('/about')}
            testID="settings-about-row"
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
  prefCard: {
    gap: spacing.md,
  },
  prefGroup: {
    gap: spacing.xs,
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
  errorText: {
    ...typography.caption,
    color: colors.danger,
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
