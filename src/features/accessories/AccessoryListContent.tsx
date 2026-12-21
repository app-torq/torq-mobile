import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { components } from '@/api/schema';
import { useFormatter, vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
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

import {
  type Accessory,
  type AccessoryFilter,
  accessorySubtitleParts,
  countAccessories,
  filterAccessories,
  isAccessoryRemoved,
} from './helpers';

type VehicleSummary = Pick<components['schemas']['Vehicle'], 'id' | 'make' | 'model' | 'model_year'>;

const FILTERS: readonly AccessoryFilter[] = ['all', 'fitted', 'removed'];

export interface AccessoryListContentProps {
  items: readonly Accessory[] | undefined;
  totalCents?: number;
  isPending: boolean;
  isRefetching: boolean;
  isError: boolean;
  error: unknown;
  onRefresh: () => void;
  onPressAccessory: (accessory: Accessory) => void;
  showCosts: boolean;
  vehiclesById?: ReadonlyMap<number, VehicleSummary>;
  safeBottom?: boolean;
}

export function AccessoryListContent({
  items,
  totalCents = 0,
  isPending,
  isRefetching,
  isError,
  error,
  onRefresh,
  onPressAccessory,
  showCosts,
  vehiclesById,
  safeBottom = false,
}: AccessoryListContentProps) {
  const { t } = useTranslation();
  const fmt = useFormatter();
  const [filter, setFilter] = useState<AccessoryFilter>('all');

  const allItems = useMemo(() => items ?? [], [items]);
  const counts = useMemo(() => countAccessories(allItems), [allItems]);
  const filtered = useMemo(() => filterAccessories(allItems, filter), [allItems, filter]);

  if (isPending && !items) {
    return (
      <View style={styles.screen}>
        <LoadingState />
      </View>
    );
  }

  const filterLabel = (key: AccessoryFilter): string => {
    switch (key) {
      case 'all':
        return t('accessories.filterAll', { count: counts.total });
      case 'fitted':
        return t('accessories.filterFitted', { count: counts.fitted });
      case 'removed':
        return t('accessories.filterRemoved', { count: counts.removed });
    }
  };

  return (
    <ScreenScrollView
      safeBottom={safeBottom}
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={onRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <OfflineBanner onRetry={onRefresh} />

      {isError && !items ? <ErrorState error={error} onRetry={onRefresh} /> : null}

      {items ? (
        allItems.length === 0 ? (
          <EmptyState
            title={t('accessories.emptyTitle')}
            subtitle={t('accessories.emptySubtitle')}
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTERS.map((key) => {
                const active = filter === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(key)}
                    style={[styles.chip, active && styles.chipActive]}
                    testID={`accessories-filter-${key}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {filterLabel(key)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {showCosts && totalCents > 0 ? (
              <Card style={styles.summaryCard} testID="accessories-total-cost-card">
                <Text style={styles.summaryLabel}>{t('accessories.total')}</Text>
                <Text style={styles.summaryValue}>{fmt.money(totalCents)}</Text>
              </Card>
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState
                title={
                  filter === 'fitted'
                    ? t('accessories.noneFitted')
                    : t('accessories.noneRemoved')
                }
              />
            ) : (
              <View style={styles.cardList}>
                {filtered.map((item) => {
                  const removed = isAccessoryRemoved(item);
                  const vehicle = vehiclesById?.get(item.vehicle_id);
                  const vehicleLabel = vehicle ? vehicleTitle(vehicle) : null;
                  const subtitleParts = accessorySubtitleParts(item, vehicleLabel);
                  const dateLine =
                    removed && item.removed_on
                      ? t('accessories.installedToRemoved', {
                          from: fmt.date(item.installed_on),
                          to: fmt.date(item.removed_on),
                        })
                      : t('accessories.installedOn', {
                          date: fmt.date(item.installed_on),
                        });

                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => onPressAccessory(item)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                      testID={`accessory-card-${item.id}`}
                    >
                      <Card style={styles.itemCard}>
                        <View style={styles.cardHeader}>
                          <Text style={styles.itemName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Badge
                            label={
                              removed ? t('accessories.removed') : t('accessories.fitted')
                            }
                            tone={removed ? 'neutral' : 'success'}
                          />
                        </View>

                        {subtitleParts.length > 0 ? (
                          <Text style={styles.itemSubtitle}>
                            {subtitleParts.join(' · ')}
                          </Text>
                        ) : null}

                        <View style={styles.metaRow}>
                          <Text style={styles.metaText}>{dateLine}</Text>
                          {showCosts && item.total_cents > 0 ? (
                            <Text style={styles.costText}>{fmt.money(item.total_cents)}</Text>
                          ) : null}
                        </View>

                        {item.warranty_until ? (
                          <View style={styles.warrantyRow}>
                            {item.warranty_expired ? (
                              <Badge
                                label={t('accessories.warrantyExpired', {
                                  date: fmt.date(item.warranty_until),
                                })}
                                tone="warning"
                              />
                            ) : (
                              <Text style={styles.metaText}>
                                {t('accessories.warrantyUntil', {
                                  date: fmt.date(item.warranty_until),
                                })}
                              </Text>
                            )}
                          </View>
                        ) : null}
                      </Card>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )
      ) : null}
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
  },
  filterRow: {
    gap: spacing.sm,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.bodyStrong,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.accentText,
  },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  summaryValue: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  cardList: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.8,
  },
  itemCard: {
    minHeight: touchTarget.min,
    gap: spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  itemName: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  itemSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  costText: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  warrantyRow: {
    alignItems: 'flex-start',
    marginTop: 2,
  },
});
