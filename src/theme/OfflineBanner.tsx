import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';

import { Button } from './Button';
import { colors, radius, spacing, typography } from './tokens';

export interface OfflineBannerProps {
  onRetry?: () => void;
}

export function OfflineBanner({ onRetry }: OfflineBannerProps) {
  const { t } = useTranslation();
  const { isOffline, lastSyncAt } = useOffline();

  if (!isOffline) return null;

  const timeLabel = lastSyncAt
    ? lastSyncAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <View style={styles.banner} accessibilityRole="alert" testID="offline-banner">
      <Text style={styles.text}>{t('offline.banner', { time: timeLabel })}</Text>
      {onRetry ? (
        <Button
          label={t('common.retry')}
          variant="secondary"
          onPress={onRetry}
          style={styles.retryButton}
          testID="offline-retry-button"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  text: {
    ...typography.caption,
    color: colors.warning,
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
});
