import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { useAuth } from '@/auth';
import { resolveSupportedLanguage } from '@/i18n';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import { Button, Card, colors, Field, ScreenScrollView, spacing, typography } from '@/theme';

export default function SetupScreen() {
  const { t, i18n } = useTranslation();
  const { serverUrl, completeSetup, changeServer } = useAuth();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setFormError(null);
    setFieldErrors({});

    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: t('onboarding.setup.passwordMismatch') });
      return;
    }

    setBusy(true);
    try {
      await completeSetup({
        username: username.trim(),
        displayName: displayName.trim() || username.trim(),
        password,
        locale: resolveSupportedLanguage(i18n.language),
      });
    } catch (err) {
      if (isApiError(err)) {
        const mapped: Record<string, string> = {};
        for (const [k, code] of Object.entries(err.fields)) {
          mapped[k] = translateErrorCode(code);
        }
        setFieldErrors(mapped);
      }
      setFormError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('onboarding.setup.title'), headerBackVisible: false }} />
      <ScreenScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t('onboarding.setup.title')}</Text>
          <Text style={styles.subtitle}>{t('onboarding.setup.subtitle')}</Text>
          {serverUrl ? <Text style={styles.serverUrl}>{serverUrl}</Text> : null}
        </View>

        {formError ? (
          <Card style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{formError}</Text>
          </Card>
        ) : null}

        <Card style={styles.card}>
          <Field
            label={t('onboarding.setup.usernameLabel')}
            value={username}
            onChangeText={setUsername}
            placeholder={t('onboarding.setup.usernamePlaceholder')}
            error={fieldErrors.username}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            testID="setup-username-input"
          />

          <Field
            label={t('onboarding.setup.displayNameLabel')}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={t('onboarding.setup.displayNamePlaceholder')}
            error={fieldErrors.display_name}
            editable={!busy}
            testID="setup-display-name-input"
          />

          <Field
            label={t('onboarding.setup.passwordLabel')}
            value={password}
            onChangeText={setPassword}
            placeholder={t('onboarding.setup.passwordPlaceholder')}
            error={fieldErrors.password}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            testID="setup-password-input"
          />

          <Field
            label={t('onboarding.setup.confirmPasswordLabel')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder={t('onboarding.setup.confirmPasswordPlaceholder')}
            error={fieldErrors.confirmPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            testID="setup-confirm-password-input"
          />

          <Button
            label={busy ? t('onboarding.setup.submitting') : t('onboarding.setup.submit')}
            onPress={() => void handleSubmit()}
            loading={busy}
            testID="setup-submit-button"
          />
        </Card>

        <Button
          label={t('onboarding.signIn.changeServer')}
          variant="ghost"
          disabled={busy}
          onPress={() => void changeServer()}
        />
      </ScreenScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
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
  serverUrl: {
    ...typography.caption,
    color: colors.textMuted,
  },
  card: {
    gap: spacing.md,
  },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
});
