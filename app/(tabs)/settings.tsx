import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth';
import { Button, Card, colors, ListRow, spacing, typography } from '@/theme';

export default function SettingsTabScreen() {
  const { t } = useTranslation();
  const { user, serverUrl, instance, serverInfo, signOut, changeServer } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const serverVersion = instance?.version ?? serverInfo?.version ?? '—';
  const apiLevel = instance?.api_version ?? serverInfo?.api_version;

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('settings.accountSection')}</Text>
        <Card style={styles.listCard}>
          <ListRow
            title={t('settings.signedInAs')}
            subtitle={user?.display_name ?? '—'}
          />
          <ListRow
            title={t('settings.role')}
            subtitle={user?.role_name ?? user?.role ?? '—'}
          />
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
  actions: {
    gap: spacing.sm,
  },
});
