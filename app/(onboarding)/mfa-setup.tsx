import * as Linking from 'expo-linking';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth';
import { translateError } from '@/i18n/translateError';
import { Button, Card, colors, ScreenScrollView, spacing, typography } from '@/theme';

export default function MfaSetupRequiredScreen() {
  const { t } = useTranslation();
  const { serverUrl, refreshSession, signOut } = useAuth();

  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleOpenWeb = async () => {
    if (!serverUrl) return;
    await Linking.openURL(serverUrl);
  };

  const handleCheckAgain = async () => {
    setNotice(null);
    setChecking(true);
    try {
      await refreshSession();
      setNotice(t('onboarding.mfaSetup.stillRequired'));
    } catch (err) {
      setNotice(translateError(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <ScreenScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Stack.Screen options={{ title: t('onboarding.mfaSetup.title'), headerBackVisible: false }} />

      <View style={styles.header}>
        <Text style={styles.title}>{t('onboarding.mfaSetup.title')}</Text>
        <Text style={styles.subtitle}>{t('onboarding.mfaSetup.subtitle')}</Text>
      </View>

      {notice ? (
        <Card style={styles.warningBanner}>
          <Text style={styles.warningText}>{notice}</Text>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Text style={styles.body}>{t('onboarding.mfaSetup.instructions')}</Text>
        {serverUrl ? <Text style={styles.url}>{serverUrl}</Text> : null}

        <Button
          label={t('onboarding.mfaSetup.openWebApp')}
          onPress={() => void handleOpenWeb()}
          disabled={!serverUrl}
          testID="mfa-setup-open-web-button"
        />

        <Button
          label={checking ? t('onboarding.mfaSetup.checking') : t('onboarding.mfaSetup.checkAgain')}
          variant="secondary"
          loading={checking}
          onPress={() => void handleCheckAgain()}
          testID="mfa-setup-check-again-button"
        />
      </Card>

      <Button
        label={t('onboarding.mfaSetup.signOut')}
        variant="ghost"
        disabled={checking}
        onPress={() => void signOut()}
        testID="mfa-setup-signout-button"
      />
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
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  url: {
    ...typography.caption,
    color: colors.textMuted,
  },
  card: {
    gap: spacing.md,
  },
  warningBanner: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
  },
  warningText: {
    ...typography.body,
    color: colors.warning,
  },
});
