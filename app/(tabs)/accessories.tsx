import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { AccessoryListContent } from '@/features/accessories/AccessoryListContent';
import { useAllAccessories, useVehicles } from '@/features/read/hooks';
import { colors, EmptyState, spacing } from '@/theme';

export default function AccessoriesTabScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const allowed = apiVersion >= 29 && canSeeArea(user, 'accessories.view');
  const showCosts = canSeeArea(user, 'costs.view');

  const accessoriesQuery = useAllAccessories();
  const vehiclesQuery = useVehicles();

  const vehiclesById = useMemo(
    () => new Map((vehiclesQuery.data ?? []).map((v) => [v.id, v])),
    [vehiclesQuery.data],
  );

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.emptyContainer]}>
        <EmptyState title={t('accessories.noAccess')} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AccessoryListContent
        items={accessoriesQuery.data?.items}
        totalCents={accessoriesQuery.data?.total_cents}
        isPending={accessoriesQuery.isPending}
        isRefetching={accessoriesQuery.isRefetching}
        isError={accessoriesQuery.isError}
        error={accessoriesQuery.error}
        onRefresh={() => {
          void accessoriesQuery.refetch();
          void vehiclesQuery.refetch();
        }}
        showCosts={showCosts}
        vehiclesById={vehiclesById}
        onPressAccessory={(item) =>
          router.push({
            pathname: '/accessories/[id]',
            params: { id: String(item.id), vehicleId: String(item.vehicle_id) },
          })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  emptyContainer: {
    padding: spacing.lg,
  },
});
