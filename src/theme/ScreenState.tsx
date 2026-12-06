import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { translateError } from '@/i18n/translateError';

import { Button } from './Button';
import { Card } from './Card';
import { colors, spacing, typography } from './tokens';

export function LoadingState({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.muted}>{message ?? t('common.loading')}</Text>
    </View>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card style={styles.errorCard} accessibilityRole="alert">
      <Text style={styles.errorText}>{translateError(error)}</Text>
      {onRetry ? (
        <Button label={t('common.retry')} variant="secondary" onPress={onRetry} />
      ) : null}
    </Card>
  );
}

export function EmptyState({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <Card style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  emptyCard: {
    gap: spacing.xs,
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyTitle: {
    ...typography.heading,
    color: colors.text,
    textAlign: 'center',
  },
});
