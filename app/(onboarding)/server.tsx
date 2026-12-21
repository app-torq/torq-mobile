import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { DEMO_SERVER_URL, probeServer, useAuth } from '@/auth';
import { Button, Card, colors, Field, ScreenScrollView, spacing, typography } from '@/theme';

export default function ServerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { serverUrl, userAgent, connectServer } = useAuth();

  const [input, setInput] = useState(serverUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleConnect = async (target: string) => {
    setError(null);
    setBusy(true);
    try {
      const result = await probeServer(target, { userAgent });
      if (!result.ok) {
        setError(t(`onboarding.server.errors.${result.reason}`));
        return;
      }
      await connectServer(result.serverUrl, result.info);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('appName'), headerBackVisible: false }} />
      <ScreenScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t('onboarding.server.title')}</Text>
          <Text style={styles.subtitle}>{t('onboarding.server.subtitle')}</Text>
        </View>

        <Card style={styles.card}>
          <Field
            label={t('onboarding.server.urlLabel')}
            value={input}
            onChangeText={(text) => {
              setInput(text);
              if (error) setError(null);
            }}
            placeholder={t('onboarding.server.urlPlaceholder')}
            hint={t('onboarding.server.urlHint')}
            error={error ?? undefined}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={() => void handleConnect(input)}
            editable={!busy}
            testID="server-url-input"
          />

          <Button
            label={busy ? t('onboarding.server.connecting') : t('onboarding.server.connect')}
            onPress={() => void handleConnect(input)}
            loading={busy}
            testID="server-connect-button"
          />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.demoTitle}>{t('onboarding.server.pairQrTitle')}</Text>
          <Text style={styles.demoSubtitle}>{t('onboarding.server.pairQrSubtitle')}</Text>
          <Button
            label={t('onboarding.server.pairQrButton')}
            variant="secondary"
            disabled={busy}
            onPress={() => router.push('/(onboarding)/pair-qr')}
            testID="server-pair-qr-button"
          />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.demoTitle}>{t('onboarding.server.demoTitle')}</Text>
          <Text style={styles.demoSubtitle}>{t('onboarding.server.demoSubtitle')}</Text>
          <Button
            label={t('onboarding.server.tryDemo')}
            variant="secondary"
            disabled={busy}
            onPress={() => {
              setInput(DEMO_SERVER_URL);
              void handleConnect(DEMO_SERVER_URL);
            }}
            testID="server-demo-button"
          />
        </Card>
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
  card: {
    gap: spacing.md,
  },
  demoTitle: {
    ...typography.heading,
    color: colors.text,
  },
  demoSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
