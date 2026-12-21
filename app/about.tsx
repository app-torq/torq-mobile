import * as Linking from 'expo-linking';
import { Stack } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { getAppVersion } from '@/api/deviceInfo';
import { useCatalogMeta } from '@/features/settings/hooks';
import {
  Card,
  colors,
  ListRow,
  LoadingState,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

const REPO_URL = 'https://github.com/app-torq/torq-mobile';
const DOCS_URL = 'https://docs.torq-app.tech';

export default function AboutScreen() {
  const { t } = useTranslation();
  const catalogQuery = useCatalogMeta();
  const datasets = catalogQuery.data?.datasets ?? [];

  return (
    <ScreenScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('about.title') }} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('about.appSection')}
        </Text>
        <Card style={styles.listCard}>
          <ListRow title={t('about.version')} subtitle={getAppVersion()} />
          <ListRow title={t('about.license')} subtitle="MIT License" />
          <ListRow
            title={t('about.sourceCode')}
            subtitle={REPO_URL}
            onPress={() => void Linking.openURL(REPO_URL)}
          />
          <ListRow
            title={t('about.documentation')}
            subtitle={DOCS_URL}
            onPress={() => void Linking.openURL(DOCS_URL)}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('about.ossSection')}
        </Text>
        <Card>
          <Text style={styles.body}>{t('about.ossDescription')}</Text>
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t('about.catalogSection')}
        </Text>
        {catalogQuery.isPending && !catalogQuery.data ? (
          <LoadingState />
        ) : datasets.length === 0 ? (
          <Card>
            <Text style={styles.muted}>{t('about.catalogEmpty')}</Text>
          </Card>
        ) : (
          <Card style={styles.listCard}>
            {datasets.map((ds) => {
              const subtitle = [
                ds.publisher ? t('about.catalogPublisher', { publisher: ds.publisher }) : null,
                ds.license ? t('about.catalogLicense', { license: ds.license }) : null,
              ]
                .filter(Boolean)
                .join(' · ');
              const linkUrl = ds.license_url || ds.uri;
              return (
                <ListRow
                  key={ds.name}
                  title={ds.name}
                  subtitle={subtitle || undefined}
                  onPress={linkUrl ? () => void Linking.openURL(linkUrl) : undefined}
                />
              );
            })}
          </Card>
        )}
      </View>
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
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
