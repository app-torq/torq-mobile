import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { useWebDAVCredentials } from '@/features/library/hooks';
import {
  useDeleteWebDAVCredentials,
  useSaveWebDAVCredentials,
} from '@/features/library/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  ErrorState,
  Field,
  LoadingState,
  OfflineBanner,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

export default function WebDAVSettingsScreen() {
  const { t } = useTranslation();
  const { instance } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();

  const serviceName = instance?.webdav?.label || 'WebDAV';
  const credsQuery = useWebDAVCredentials();
  const saveMutation = useSaveWebDAVCredentials();
  const deleteMutation = useDeleteWebDAVCredentials();

  const [replacing, setReplacing] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const creds = credsQuery.data;
  const showForm = !creds?.configured || replacing;

  const handleSave = async () => {
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) return;
    setError(null);
    setSavedNotice(false);
    try {
      await saveMutation.mutateAsync({ username: trimmedUser, password });
      setPassword('');
      setReplacing(false);
      setSavedNotice(true);
    } catch (err) {
      setError(translateError(err));
    }
  };

  const handleRemove = () => {
    Alert.alert(
      t('settings.webdav.removeTitle', { name: serviceName }),
      t('settings.webdav.removeBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('library.actions.delete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setError(null);
              setSavedNotice(false);
              try {
                await deleteMutation.mutateAsync();
                setUsername('');
                setPassword('');
                setReplacing(false);
              } catch (err) {
                setError(translateError(err));
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: serviceName }} />
      <ScreenScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner onRetry={() => void credsQuery.refetch()} />

        {credsQuery.isPending && !creds ? (
          <LoadingState />
        ) : credsQuery.isError && !creds ? (
          <ErrorState
            error={credsQuery.error}
            onRetry={() => void credsQuery.refetch()}
          />
        ) : (
          <Card style={styles.card}>
            <Text style={styles.bodyText}>
              {t('settings.webdav.intro', { name: serviceName })}
            </Text>

            {savedNotice ? (
              <Text style={styles.successText}>{t('settings.webdav.saved')}</Text>
            ) : null}

            {error ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            {creds?.configured ? (
              <View style={styles.statusBox}>
                <View style={styles.statusHeader}>
                  <Badge label={t('settings.webdav.connected')} tone="success" />
                </View>
                {creds.username ? (
                  <Text style={styles.bodyStrong}>
                    {t('settings.webdav.signedInAs', { account: creds.username })}
                  </Text>
                ) : null}
                {creds.verified_at ? (
                  <Text style={styles.captionText}>
                    {t('settings.webdav.verified', { date: fmt.date(creds.verified_at) })}
                  </Text>
                ) : null}
                <View style={styles.actionsRow}>
                  {!replacing ? (
                    <Button
                      label={t('settings.webdav.replace')}
                      variant="secondary"
                      disabled={isOffline}
                      onPress={() => {
                        setUsername(creds.username ?? '');
                        setPassword('');
                        setError(null);
                        setReplacing(true);
                      }}
                      style={styles.actionBtn}
                      testID="webdav-replace-button"
                    />
                  ) : null}
                  <Button
                    label={t('library.actions.delete')}
                    variant="danger"
                    loading={deleteMutation.isPending}
                    disabled={isOffline || deleteMutation.isPending}
                    onPress={handleRemove}
                    style={styles.actionBtn}
                    testID="webdav-remove-button"
                  />
                </View>
              </View>
            ) : null}

            {showForm ? (
              <View style={styles.form}>
                <Text style={styles.captionText}>
                  {t('settings.webdav.appPasswordHint')}
                </Text>
                <Field
                  label={t('settings.webdav.username')}
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saveMutation.isPending}
                  testID="webdav-username-input"
                />
                <Field
                  label={t('settings.webdav.password')}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saveMutation.isPending}
                  testID="webdav-password-input"
                />
                <View style={styles.actionsRow}>
                  <Button
                    label={
                      saveMutation.isPending
                        ? t('settings.webdav.checking')
                        : t('settings.webdav.save')
                    }
                    loading={saveMutation.isPending}
                    disabled={
                      isOffline ||
                      !username.trim() ||
                      !password ||
                      saveMutation.isPending
                    }
                    onPress={() => void handleSave()}
                    style={styles.actionBtn}
                    testID="webdav-save-button"
                  />
                  {replacing ? (
                    <Button
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={() => {
                        setReplacing(false);
                        setPassword('');
                        setError(null);
                      }}
                      style={styles.actionBtn}
                    />
                  ) : null}
                </View>
              </View>
            ) : null}
          </Card>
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
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  bodyText: {
    ...typography.body,
    color: colors.text,
  },
  bodyStrong: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  captionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  successText: {
    ...typography.caption,
    color: colors.success,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  statusBox: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  form: {
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    minWidth: 120,
  },
});
