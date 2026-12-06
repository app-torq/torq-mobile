import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card, colors, spacing, typography } from '@/theme';

export default function VehiclesTabScreen() {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Card>
        <Text style={styles.title}>{t('tabs.vehicles')}</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
});
