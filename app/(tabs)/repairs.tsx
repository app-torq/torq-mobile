import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { type RepairStatusFilter, useRepairs, useVehicles } from '@/features/read/hooks';
import { repairStatusLabel, repairStatusTone } from '@/features/read/labels';
import { useFormatter, vehicleTitle } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

const FILTERS: readonly RepairStatusFilter[] = [
  'all',
  'planned',
  'in_progress',
  'waiting_on_parts',
  'completed',
];

export default function RepairsTabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const [filter, setFilter] = useState<RepairStatusFilter>('all');

  const allowed = canSeeArea(user, 'repairs.view');
  const repairsQuery = useRepairs({ status: filter });
  const vehiclesQuery = useVehicles();

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.content]}>
        <EmptyState title={t('repairs.noAccess')} />
      </View>
    );
  }

  const vehiclesById = new Map((vehiclesQuery.data ?? []).map((v) => [v.id, v]));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={repairsQuery.isRefetching}
          onRefresh={() => void repairsQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <OfflineBanner onRetry={() => void repairsQuery.refetch()} />

      {hasUserPermission(user, 'repairs.write') ? (
        <Button
          label={t('write.repair.addButton')}
          disabled={isOffline}
          onPress={() => router.push('/repairs/new')}
          testID="repairs-new-button"
        />
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((key) => {
          const active = filter === key;
          const label = key === 'all' ? t('repairs.filterAll') : repairStatusLabel(key, t);
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {repairsQuery.isPending && !repairsQuery.data ? <LoadingState /> : null}

      {repairsQuery.isError && !repairsQuery.data ? (
        <ErrorState error={repairsQuery.error} onRetry={() => void repairsQuery.refetch()} />
      ) : null}

      {repairsQuery.data ? (
        repairsQuery.data.items.length === 0 ? (
          <EmptyState
            title={t('repairs.emptyTitle')}
            subtitle={t('repairs.emptySubtitle')}
          />
        ) : (
          <Card style={styles.listCard}>
            {repairsQuery.data.items.map((rep) => {
              const vehicle = vehiclesById.get(rep.vehicle_id);
              const subParts = [
                vehicle ? vehicleTitle(vehicle) : null,
                rep.parts_total_cents > 0 ? fmt.money(rep.parts_total_cents) : null,
                rep.fault_codes.length > 0 ? rep.fault_codes.join(', ') : null,
              ].filter(Boolean);
              return (
                <ListRow
                  key={rep.id}
                  title={rep.title}
                  subtitle={subParts.join(' · ')}
                  trailing={
                    <Badge
                      label={repairStatusLabel(rep.status, t)}
                      tone={repairStatusTone(rep.status)}
                    />
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/repairs/[id]',
                      params: { id: String(rep.id) },
                    })
                  }
                />
              );
            })}
          </Card>
        )
      ) : null}
    </ScrollView>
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
});
