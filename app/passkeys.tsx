import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { unwrapApiCall } from '@/api/client';
import { getDeviceName } from '@/api/deviceInfo';
import { useOffline } from '@/api/OfflineContext';
import { canUsePasskeys, useAuth } from '@/auth';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  EmptyState,
  Field,
  OfflineBanner,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

import { createPasskey, PasskeyError } from '../modules/torq-passkeys/src';

const MFA_QUERY_KEY = ['me', 'mfa'] as const;

export default function PasskeysScreen() {
  const { t } = useTranslation();
  const { client, serverUrl, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const queryClient = useQueryClient();

  const [name, setName] = useState(() => getDeviceName());
  const [error, setError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const apiLevel = instance?.api_version ?? serverInfo?.api_version;
  const isDemo = Boolean(instance?.demo_mode ?? serverInfo?.demo_mode);
  const supported = !isDemo && canUsePasskeys({ apiVersion: apiLevel, serverUrl });

  const mfaQuery = useQuery({
    queryKey: MFA_QUERY_KEY,
    enabled: Boolean(client) && supported,
    queryFn: async () => {
      if (!client) throw new Error('Not connected');
      return unwrapApiCall(client.GET('/me/mfa'));
    },
  });

  const addMutation = useMutation({
    mutationFn: async (label: string) => {
      if (!client) throw new Error('Not connected');
      const start = await unwrapApiCall(client.POST('/me/passkeys/options'));
      const credential = await createPasskey(start.options);
      return unwrapApiCall(
        client.POST('/me/passkeys', {
          body: {
            session: start.session,
            name: label.trim() || getDeviceName(),
            credential,
          },
        }),
      );
    },
    onSuccess: (res) => {
      setError(null);
      setName(getDeviceName());
      if (res.recovery_codes && res.recovery_codes.length > 0) {
        setRecoveryCodes(res.recovery_codes);
      }
      void queryClient.invalidateQueries({ queryKey: MFA_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof PasskeyError) {
        if (err.code === 'cancelled') return;
        setError(t('passkeys.errors.failed'));
        return;
      }
      setError(translateError(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not connected');
      await unwrapApiCall(
        client.DELETE('/me/passkeys/{id}', {
          params: { path: { id } },
        }),
      );
    },
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: MFA_QUERY_KEY });
    },
    onError: (err) => {
      setError(translateError(err));
    },
  });

  const confirmDelete = (id: number, label: string) => {
    Alert.alert(
      t('passkeys.removeConfirmTitle'),
      t('passkeys.removeConfirmBody', { name: label }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('passkeys.remove'),
          style: 'destructive',
          onPress: () => deleteMutation.mutate(id),
        },
      ],
    );
  };

  const passkeys = mfaQuery.data?.passkeys ?? [];
  const serverAvailable = mfaQuery.data?.passkeys_available ?? true;
  const busy = addMutation.isPending || deleteMutation.isPending;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('passkeys.title') }} />
      <ScreenScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner />

        {!supported ? (
          <EmptyState title={t('passkeys.unavailable')} />
        ) : mfaQuery.isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : mfaQuery.isError ? (
          <Card style={styles.errorBanner}>
            <Text style={styles.errorText}>{translateError(mfaQuery.error)}</Text>
            <Button
              label={t('common.retry')}
              variant="secondary"
              onPress={() => void mfaQuery.refetch()}
            />
          </Card>
        ) : !serverAvailable ? (
          <EmptyState title={t('passkeys.serverUnavailable')} />
        ) : (
          <>
            {error ? (
              <Card style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </Card>
            ) : null}

            {recoveryCodes ? (
              <Card style={styles.recoveryCard}>
                <Text style={styles.sectionHeading}>{t('passkeys.recoveryCodesTitle')}</Text>
                <Text style={styles.subtitle}>{t('passkeys.recoveryCodesHint')}</Text>
                <View style={styles.codeGrid}>
                  {recoveryCodes.map((code) => (
                    <Text key={code} style={styles.recoveryCode} selectable>
                      {code}
                    </Text>
                  ))}
                </View>
                <Button
                  label={t('passkeys.recoveryCodesDone')}
                  variant="secondary"
                  onPress={() => setRecoveryCodes(null)}
                />
              </Card>
            ) : null}

            <Card style={styles.card}>
              <Text style={styles.sectionHeading}>{t('passkeys.addTitle')}</Text>
              <Text style={styles.subtitle}>{t('passkeys.addSubtitle')}</Text>
              <Field
                label={t('passkeys.nameLabel')}
                value={name}
                onChangeText={setName}
                placeholder={t('passkeys.namePlaceholder')}
                editable={!busy && !isOffline}
                testID="passkey-name-input"
              />
              <Button
                label={addMutation.isPending ? t('passkeys.adding') : t('passkeys.addButton')}
                onPress={() => {
                  setError(null);
                  addMutation.mutate(name);
                }}
                loading={addMutation.isPending}
                disabled={busy || isOffline}
                testID="passkey-add-button"
              />
            </Card>

            <View style={styles.section}>
              <Text style={styles.sectionLabel} accessibilityRole="header">
                {t('passkeys.registeredSection')}
              </Text>
              {passkeys.length === 0 ? (
                <Card style={styles.card}>
                  <Text style={styles.subtitle}>{t('passkeys.empty')}</Text>
                </Card>
              ) : (
                <Card style={styles.listCard}>
                  {passkeys.map((pk) => {
                    const lastUsed = pk.last_used_at
                      ? t('passkeys.lastUsed', { date: fmt.date(pk.last_used_at) })
                      : t('passkeys.neverUsed');
                    return (
                      <View key={pk.id} style={styles.passkeyRow}>
                        <View style={styles.passkeyMeta}>
                          <Text style={styles.passkeyName}>{pk.name}</Text>
                          <Text style={styles.passkeyDates}>
                            {t('passkeys.addedOn', { date: fmt.date(pk.created_at) })} · {lastUsed}
                          </Text>
                        </View>
                        <Button
                          label={t('passkeys.remove')}
                          variant="ghost"
                          disabled={busy || isOffline}
                          onPress={() => confirmDelete(pk.id, pk.name)}
                        />
                      </View>
                    );
                  })}
                </Card>
              )}
            </View>
          </>
        )}
      </ScreenScrollView>
    </KeyboardAvoidingView>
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
  centered: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  card: {
    gap: spacing.md,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  sectionHeading: {
    ...typography.heading,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    gap: spacing.sm,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  recoveryCard: {
    borderColor: colors.warning,
    gap: spacing.md,
  },
  codeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  recoveryCode: {
    ...typography.bodyStrong,
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  passkeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  passkeyMeta: {
    flex: 1,
    gap: 2,
  },
  passkeyName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  passkeyDates: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
