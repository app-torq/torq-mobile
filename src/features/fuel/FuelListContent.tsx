import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { FillUp, FillUpSummary } from '@/features/fuel/helpers';
import type { Formatter } from '@/lib/format';
import type { DistanceUnit } from '@/lib/units';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  RichText,
  spacing,
  typography,
} from '@/theme';

export interface FuelListContentProps {
  items: FillUp[];
  summary: FillUpSummary;
  hasOdometer: boolean;
  distanceUnit: DistanceUnit;
  fuelLogging: boolean;
  canManageFuelLogging: boolean;
  canWrite: boolean;
  canDelete: boolean;
  showCosts: boolean;
  showNotes: boolean;
  isOffline: boolean;
  isTogglingLogging: boolean;
  toggleError?: string | null;
  fmt: Formatter;
  onToggleFuelLogging: (enabled: boolean) => void;
  onAdd: () => void;
  onEdit: (fillUp: FillUp) => void;
  onDelete: (fillUp: FillUp) => void;
}

export function FuelListContent({
  items,
  summary,
  hasOdometer,
  distanceUnit,
  fuelLogging,
  canManageFuelLogging,
  canWrite,
  canDelete,
  showCosts,
  showNotes,
  isOffline,
  isTogglingLogging,
  toggleError,
  fmt,
  onToggleFuelLogging,
  onAdd,
  onEdit,
  onDelete,
}: FuelListContentProps) {
  const { t } = useTranslation();

  const averageEconomy = hasOdometer
    ? fmt.economy(summary.measured_distance_km, summary.measured_volume_ml)
    : null;
  const writesEnabled = fuelLogging && !isOffline;
  const none = t('fuel.list.none');

  return (
    <View style={styles.container}>
      {canManageFuelLogging ? (
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleMeta}>
              <Text style={styles.toggleTitle}>{t('fuel.loggingToggle')}</Text>
              <Text style={styles.toggleHint}>{t('fuel.loggingToggleHint')}</Text>
            </View>
            <Switch
              value={fuelLogging}
              onValueChange={onToggleFuelLogging}
              disabled={isOffline || isTogglingLogging}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.text}
              accessibilityLabel={t('fuel.loggingToggle')}
              testID="fuel-logging-switch"
            />
          </View>
          {toggleError ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {toggleError}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {!fuelLogging ? (
        <Card style={styles.noticeCard}>
          <Text style={styles.noticeText} testID="fuel-logging-off-notice">
            {t('fuel.loggingOffNotice')}
          </Text>
        </Card>
      ) : null}

      {canWrite && fuelLogging ? (
        <Button
          label={t('fuel.add')}
          disabled={!writesEnabled}
          onPress={onAdd}
          testID="fuel-add-button"
        />
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title={t('fuel.title')}
          subtitle={fuelLogging ? t('fuel.empty') : t('fuel.emptyOff')}
        />
      ) : (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('fuel.summary.label')}
            </Text>
            <View style={styles.statsGrid}>
              {averageEconomy ? (
                <Card style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('fuel.summary.economy')}</Text>
                  <Text style={styles.statValue} testID="fuel-summary-economy">
                    {averageEconomy}
                  </Text>
                </Card>
              ) : null}
              {showCosts ? (
                <Card style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('fuel.summary.cost')}</Text>
                  <Text style={styles.statValue} testID="fuel-summary-cost">
                    {fmt.money(summary.total_cost_cents)}
                  </Text>
                </Card>
              ) : null}
              <Card style={styles.statCard}>
                <Text style={styles.statLabel}>{t('fuel.summary.volume')}</Text>
                <Text style={styles.statValue} testID="fuel-summary-volume">
                  {fmt.fuelVolume(summary.total_volume_ml)}
                </Text>
                <Text style={styles.statDetail}>
                  {t('fuel.summary.count', { count: summary.count })}
                </Text>
              </Card>
              {averageEconomy ? (
                <Card style={styles.statCard}>
                  <Text style={styles.statLabel}>{t('fuel.summary.distance')}</Text>
                  <Text style={styles.statValue} testID="fuel-summary-distance">
                    {fmt.distance(summary.measured_distance_km, distanceUnit)}
                  </Text>
                </Card>
              ) : null}
            </View>
            {hasOdometer && !averageEconomy ? (
              <Text style={styles.hintText}>{t('fuel.summary.needsTwoFull')}</Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('fuel.list.label')}
            </Text>
            <View style={styles.list}>
              {items.map((item) => {
                const segmentEconomy =
                  hasOdometer &&
                  item.economy_distance_km !== null &&
                  item.economy_volume_ml !== null
                    ? fmt.economy(item.economy_distance_km, item.economy_volume_ml)
                    : null;

                return (
                  <Card
                    key={item.id}
                    style={styles.itemCard}
                    testID={`fill-up-card-${item.id}`}
                  >
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemDate}>{fmt.date(item.fill_date)}</Text>
                      <View style={styles.badges}>
                        {!item.full_tank ? (
                          <Badge label={t('fuel.markers.partial')} tone="neutral" />
                        ) : null}
                        {item.missed_previous ? (
                          <Badge label={t('fuel.markers.missedPrevious')} tone="warning" />
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.primaryMetrics}>
                      <Text style={styles.primaryValue}>
                        {fmt.fuelVolume(item.volume_ml)}
                      </Text>
                      {showCosts && item.total_cost_cents !== null ? (
                        <Text style={styles.primaryValue}>
                          {fmt.money(item.total_cost_cents)}
                        </Text>
                      ) : null}
                      {showCosts && item.price_per_l_cents !== null ? (
                        <Text style={styles.secondaryValue}>
                          {fmt.fuelPrice(item.price_per_l_cents)}
                        </Text>
                      ) : null}
                    </View>

                    {hasOdometer ? (
                      <View style={styles.metaRow}>
                        <Text style={styles.metaText}>
                          {t('fuel.list.odometer')}:{' '}
                          {item.odometer_km !== null
                            ? fmt.distance(item.odometer_km, distanceUnit)
                            : none}
                        </Text>
                        <Text style={styles.metaText}>
                          {t('fuel.list.economy')}: {segmentEconomy ?? none}
                        </Text>
                      </View>
                    ) : null}

                    {showNotes && item.notes ? (
                      <RichText text={item.notes} />
                    ) : null}

                    {fuelLogging && (canWrite || canDelete) ? (
                      <View style={styles.itemActions}>
                        {canWrite ? (
                          <Button
                            label={t('common.edit')}
                            variant="secondary"
                            disabled={isOffline}
                            onPress={() => onEdit(item)}
                            style={styles.actionButton}
                            testID={`fill-up-edit-${item.id}`}
                          />
                        ) : null}
                        {canDelete ? (
                          <Button
                            label={t('common.delete')}
                            variant="danger"
                            disabled={isOffline}
                            onPress={() => onDelete(item)}
                            style={styles.actionButton}
                            testID={`fill-up-delete-${item.id}`}
                          />
                        ) : null}
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  toggleCard: {
    gap: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    gap: spacing.md,
  },
  toggleMeta: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  toggleHint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  noticeCard: {
    borderColor: colors.warning,
  },
  noticeText: {
    ...typography.caption,
    color: colors.textSecondary,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statCard: {
    flexGrow: 1,
    minWidth: '45%',
    gap: 4,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statValue: {
    ...typography.metric,
    color: colors.text,
  },
  statDetail: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  hintText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.md,
  },
  itemCard: {
    gap: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  itemDate: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  primaryMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: spacing.md,
  },
  primaryValue: {
    ...typography.title,
    color: colors.text,
  },
  secondaryValue: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  itemActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionButton: {
    flex: 1,
  },
});
