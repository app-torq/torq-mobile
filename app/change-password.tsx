import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { ChangePasswordForm } from '@/features/settings/ChangePasswordForm';
import { canChangePassword, useChangePassword } from '@/features/settings/hooks';
import { colors, EmptyState, OfflineBanner, spacing } from '@/theme';

export default function ChangePasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const changePassword = useChangePassword();

  const isDemo = Boolean(instance?.demo_mode ?? serverInfo?.demo_mode);
  const allowed = canChangePassword(user, isDemo);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('passwordChange.title') }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner />
        {allowed ? (
          <ChangePasswordForm
            disabled={isOffline}
            onSubmit={async (body) => {
              await changePassword.mutateAsync(body);
            }}
            onDone={() => router.back()}
          />
        ) : (
          <View style={styles.unavailable}>
            <EmptyState title={t('passwordChange.unavailable')} />
          </View>
        )}
      </ScrollView>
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
  unavailable: {
    paddingTop: spacing.lg,
  },
});
