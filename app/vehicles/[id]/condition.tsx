import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  type ConditionReportSummary,
  ratingTone,
} from '@/features/condition/helpers';
import { useConditionReports } from '@/features/condition/hooks';
import { countOpenMarks } from '@/features/damageMap/helpers';
import { useDamageMapAccess, useDamageMarks } from '@/features/damageMap/hooks';
import { useVehicle } from '@/features/read/hooks';
import { useFormatter, vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function VehicleConditionReportsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const canView = canSeeArea(user, 'condition_reports.view');
  const { supported: damageMapSupported } = useDamageMapAccess();
  const vehicleQuery = useVehicle(vehicleId);
  const reportsQuery = useConditionReports(vehicleId);
  const damageMarksQuery = useDamageMarks(vehicleId);
  const v = vehicleQuery.data;
  const openDamageMarks = countOpenMarks(damageMarksQuery.data ?? []);

  const canWrite = hasUserPermission(user, 'condition_reports.write', v);
  const unit = vehicleDistanceUnit(v);

  if (!canView) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('condition.reportsTitle') }} />
        <EmptyState
          title={t('condition.reportsTitle')}
          subtitle={t('condition.noAccess')}
        />
      </View>
    );
  }

  if (reportsQuery.isPending && !reportsQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('condition.reportsTitle') }} />
        <LoadingState />
      </View>
    );
  }

  const reports = reportsQuery.data ?? [];
  const headerTitle = v
    ? `${vehicleTitle(v)} · ${t('condition.title')}`
    : t('condition.reportsTitle');

  const openCreate = () => {
    router.push({
      pathname: '/vehicles/[id]/condition-form',
      params: { id: String(vehicleId) },
    });
  };

  const renderReportCard = (report: ConditionReportSummary) => {
    const checkedCount = report.ratings.good + report.ratings.fair + report.ratings.poor;
    const title = report.title.trim()
      ? report.title
      : t('condition.untitled', { date: fmt.date(report.report_date) });

    return (
      <Pressable
        key={report.id}
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/condition-reports/[id]',
            params: { id: String(report.id) },
          })
        }
        style={({ pressed }) => [styles.reportRow, pressed && styles.reportRowPressed]}
        testID={`condition-report-row-${report.id}`}
      >
        <View style={styles.reportHeader}>
          <Text style={styles.reportTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.reportDate}>{fmt.date(report.report_date)}</Text>
        </View>
        {v?.has_odometer && report.odometer_km !== null ? (
          <Text style={styles.reportMeta}>{fmt.distance(report.odometer_km, unit)}</Text>
        ) : null}
        <View style={styles.badgeRow}>
          {report.ratings.good > 0 ? (
            <Badge
              label={t('condition.summary.good', { count: report.ratings.good })}
              tone={ratingTone('good')}
            />
          ) : null}
          {report.ratings.fair > 0 ? (
            <Badge
              label={t('condition.summary.fair', { count: report.ratings.fair })}
              tone={ratingTone('fair')}
            />
          ) : null}
          {report.ratings.poor > 0 ? (
            <Badge
              label={t('condition.summary.poor', { count: report.ratings.poor })}
              tone={ratingTone('poor')}
            />
          ) : null}
          {checkedCount === 0 ? (
            <Badge label={t('condition.summary.nothingChecked')} tone="neutral" />
          ) : null}
          {report.open_findings > 0 ? (
            <Badge
              label={t('condition.summary.openFindings', { count: report.open_findings })}
              tone="info"
            />
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={reportsQuery.isRefetching}
          onRefresh={() => void reportsQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: headerTitle }} />
      <OfflineBanner onRetry={() => void reportsQuery.refetch()} />

      <Card style={styles.introCard}>
        <Text style={styles.introText}>{t('condition.intro')}</Text>
        {canWrite ? (
          <Button
            label={t('condition.add')}
            disabled={isOffline}
            onPress={openCreate}
            testID="condition-add-report-button"
          />
        ) : null}
      </Card>

      {damageMapSupported ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/vehicles/[id]/damage-map',
              params: { id: String(vehicleId) },
            })
          }
          style={({ pressed }) => [styles.reportRow, pressed && styles.reportRowPressed]}
          testID="condition-damage-map-entry"
        >
          <View style={styles.reportHeader}>
            <Text style={styles.reportTitle}>{t('damageMap.title')}</Text>
            {openDamageMarks > 0 ? (
              <Badge
                label={t('damageMap.openCount', { count: openDamageMarks })}
                tone="warning"
              />
            ) : null}
          </View>
          <Text style={styles.introText}>{t('damageMap.entry')}</Text>
        </Pressable>
      ) : null}

      {reportsQuery.isError && reports.length === 0 ? (
        <ErrorState error={reportsQuery.error} onRetry={() => void reportsQuery.refetch()} />
      ) : reports.length === 0 ? (
        <EmptyState
          title={t('condition.empty')}
          subtitle={t('condition.intro')}
        />
      ) : (
        <View style={styles.list}>{reports.map(renderReportCard)}</View>
      )}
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
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  introCard: {
    gap: spacing.md,
  },
  introText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.md,
  },
  reportRow: {
    minHeight: touchTarget.min,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  reportRowPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  reportTitle: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  reportDate: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  reportMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
