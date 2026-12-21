import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { canUsePasskeys, canUseQrPairing, DEMO_CREDENTIALS, useAuth } from '@/auth';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import {
  Badge,
  Button,
  Card,
  colors,
  Field,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

import { PasskeyError } from '../../modules/torq-passkeys/src';

interface MfaState {
  challenge: string;
  methods: string[];
  mode: 'totp' | 'recovery_code';
}

export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    serverUrl,
    serverInfo,
    sessionExpired,
    signIn,
    signInWithPasskey,
    completeMfa,
    completeMfaWithPasskey,
    changeServer,
  } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mfa, setMfa] = useState<MfaState | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const serverTitle = serverInfo?.branding?.name?.trim() || serverUrl || t('appName');

  const formatAuthError = (err: unknown): { message: string; fields: Record<string, string> } => {
    if (isApiError(err)) {
      if (err.status === 429 && err.code === 'auth.throttled') {
        const seconds = Number(err.params.retry_after_s ?? 0);
        if (seconds > 0) {
          return {
            message: t('onboarding.signIn.throttled', { seconds }),
            fields: {},
          };
        }
      }
      const fields: Record<string, string> = {};
      for (const [k, code] of Object.entries(err.fields)) {
        fields[k] = translateErrorCode(code);
      }
      return {
        message: translateError(err),
        fields,
      };
    }
    return { message: translateError(err), fields: {} };
  };

  const handleSignIn = async () => {
    setFormError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      const result = await signIn({ username: username.trim(), password });
      if (result.status === 'mfa_required') {
        const defaultMode = result.methods.includes('totp') ? 'totp' : 'recovery_code';
        setMfa({
          challenge: result.challenge,
          methods: result.methods,
          mode: defaultMode,
        });
        setMfaCode('');
      }
    } catch (err) {
      const parsed = formatAuthError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fields);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteMfa = async () => {
    if (!mfa) return;
    setFormError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      await completeMfa(
        mfa.mode === 'recovery_code'
          ? { challenge: mfa.challenge, recoveryCode: mfaCode.trim() }
          : { challenge: mfa.challenge, code: mfaCode.trim() },
      );
    } catch (err) {
      const parsed = formatAuthError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fields);
      if (isApiError(err) && err.code === 'auth.mfa_challenge_expired') {
        setMfa(null);
        setMfaCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasskeySignIn = async () => {
    setFormError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      await signInWithPasskey();
    } catch (err) {
      if (err instanceof PasskeyError) {
        if (err.code === 'cancelled') return;
        setFormError(
          err.code === 'no_credential'
            ? t('onboarding.signIn.passkeyNoCredential')
            : t('onboarding.signIn.passkeyFailed'),
        );
        return;
      }
      const parsed = formatAuthError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fields);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteMfaWithPasskey = async () => {
    if (!mfa) return;
    setFormError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      await completeMfaWithPasskey(mfa.challenge);
    } catch (err) {
      if (err instanceof PasskeyError) {
        if (err.code === 'cancelled') return;
        setFormError(
          err.code === 'no_credential'
            ? t('onboarding.signIn.passkeyNoCredential')
            : t('onboarding.signIn.passkeyFailed'),
        );
        return;
      }
      const parsed = formatAuthError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fields);
      if (isApiError(err) && err.code === 'auth.mfa_challenge_expired') {
        setMfa(null);
        setMfaCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const canUseRecovery = mfa ? mfa.methods.includes('recovery_code') : false;
  const canUseTotp = mfa ? mfa.methods.includes('totp') : false;
  const passkeysEnabled = canUsePasskeys({ apiVersion: serverInfo?.api_version, serverUrl });
  const canUsePasskeyMfa = Boolean(mfa && mfa.methods.includes('passkey') && passkeysEnabled);
  const qrPairingEnabled = canUseQrPairing(serverInfo?.api_version);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen
        options={{
          title: mfa ? t('onboarding.signIn.mfaTitle') : t('onboarding.signIn.title'),
          headerBackVisible: false,
        }}
      />
      <ScreenScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.serverRow}>
          <View style={styles.serverMeta}>
            <Text style={styles.title}>{serverTitle}</Text>
            {serverUrl ? <Text style={styles.serverUrl}>{serverUrl}</Text> : null}
          </View>
          {serverInfo?.demo_mode ? <Badge label="DEMO" tone="info" /> : null}
        </View>

        {sessionExpired ? (
          <Card style={styles.warningBanner}>
            <Text style={styles.warningText}>{t('onboarding.signIn.sessionExpired')}</Text>
          </Card>
        ) : null}

        {serverInfo?.demo_mode && !mfa ? (
          <Card style={styles.infoBanner}>
            <Text style={styles.infoText}>{t('onboarding.signIn.demoNotice')}</Text>
            <Button
              label={t('onboarding.signIn.fillDemo')}
              variant="secondary"
              onPress={() => {
                setUsername(DEMO_CREDENTIALS.username);
                setPassword(DEMO_CREDENTIALS.password);
                setFormError(null);
              }}
              testID="fill-demo-credentials-button"
            />
          </Card>
        ) : null}

        {formError ? (
          <Card style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{formError}</Text>
          </Card>
        ) : null}

        {mfa ? (
          <Card style={styles.card}>
            <Text style={styles.subtitle}>
              {mfa.mode === 'recovery_code'
                ? t('onboarding.signIn.mfaRecoverySubtitle')
                : t('onboarding.signIn.mfaSubtitle')}
            </Text>

            <Field
              label={
                mfa.mode === 'recovery_code'
                  ? t('onboarding.signIn.mfaRecoveryLabel')
                  : t('onboarding.signIn.mfaCodeLabel')
              }
              value={mfaCode}
              onChangeText={setMfaCode}
              placeholder={
                mfa.mode === 'recovery_code'
                  ? t('onboarding.signIn.mfaRecoveryPlaceholder')
                  : t('onboarding.signIn.mfaCodePlaceholder')
              }
              error={fieldErrors.code ?? fieldErrors.recovery_code}
              keyboardType={mfa.mode === 'totp' ? 'number-pad' : 'default'}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void handleCompleteMfa()}
              editable={!busy}
              testID="mfa-code-input"
            />

            <Button
              label={busy ? t('onboarding.signIn.verifying') : t('onboarding.signIn.verify')}
              onPress={() => void handleCompleteMfa()}
              loading={busy}
              testID="mfa-verify-button"
            />

            {canUsePasskeyMfa ? (
              <Button
                label={t('onboarding.signIn.usePasskey')}
                variant="secondary"
                disabled={busy}
                onPress={() => void handleCompleteMfaWithPasskey()}
                testID="mfa-passkey-button"
              />
            ) : null}

            {mfa.mode === 'totp' && canUseRecovery ? (
              <Button
                label={t('onboarding.signIn.useRecoveryCode')}
                variant="ghost"
                disabled={busy}
                onPress={() => {
                  setMfa({ ...mfa, mode: 'recovery_code' });
                  setMfaCode('');
                  setFormError(null);
                }}
              />
            ) : null}

            {mfa.mode === 'recovery_code' && canUseTotp ? (
              <Button
                label={t('onboarding.signIn.useTotpCode')}
                variant="ghost"
                disabled={busy}
                onPress={() => {
                  setMfa({ ...mfa, mode: 'totp' });
                  setMfaCode('');
                  setFormError(null);
                }}
              />
            ) : null}

            <Button
              label={t('onboarding.signIn.backToSignIn')}
              variant="secondary"
              disabled={busy}
              onPress={() => {
                setMfa(null);
                setMfaCode('');
                setFormError(null);
              }}
            />
          </Card>
        ) : (
          <Card style={styles.card}>
            <Field
              label={t('onboarding.signIn.usernameLabel')}
              value={username}
              onChangeText={setUsername}
              placeholder={t('onboarding.signIn.usernamePlaceholder')}
              error={fieldErrors.username}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
              returnKeyType="next"
              editable={!busy}
              testID="signin-username-input"
            />

            <Field
              label={t('onboarding.signIn.passwordLabel')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('onboarding.signIn.passwordPlaceholder')}
              error={fieldErrors.password}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void handleSignIn()}
              editable={!busy}
              testID="signin-password-input"
            />

            <Button
              label={busy ? t('onboarding.signIn.submitting') : t('onboarding.signIn.submit')}
              onPress={() => void handleSignIn()}
              loading={busy}
              testID="signin-submit-button"
            />

            {passkeysEnabled ? (
              <Button
                label={t('onboarding.signIn.passkeySubmit')}
                variant="secondary"
                disabled={busy}
                onPress={() => void handlePasskeySignIn()}
                testID="signin-passkey-button"
              />
            ) : null}

            {qrPairingEnabled ? (
              <Button
                label={t('onboarding.signIn.pairQrSubmit')}
                variant="secondary"
                disabled={busy}
                onPress={() => router.push('/(onboarding)/pair-qr')}
                testID="signin-pair-qr-button"
              />
            ) : null}
          </Card>
        )}

        <Button
          label={t('onboarding.signIn.changeServer')}
          variant="ghost"
          disabled={busy}
          onPress={() => void changeServer()}
          testID="change-server-button"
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
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  serverMeta: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  serverUrl: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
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
  infoBanner: {
    backgroundColor: colors.infoSurface,
    borderColor: colors.info,
    gap: spacing.md,
  },
  infoText: {
    ...typography.body,
    color: colors.info,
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
