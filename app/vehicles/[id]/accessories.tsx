import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { AccessoryListContent } from '@/features/accessories/AccessoryListContent';
import { useVehicleAccessories } from '@/features/read/hooks';
import { colors, EmptyState, spacing } from '@/theme';

export default function VehicleAccessoriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const allowed = apiVersion >= 15 && canSeeArea(user, 'accessories.view');
  const showCosts = canSeeArea(user, 'costs.view');

  const accessoriesQuery = useVehicleAccessories(vehicleId);

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.emptyContainer]}>
        <Stack.Screen options={{ title: t('accessories.title') }} />
        <EmptyState title={t('accessories.noAccess')} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('accessories.title') }} />
      <AccessoryListContent
        items={accessoriesQuery.data?.items}
        totalCents={accessoriesQuery.data?.total_cents}
        isPending={accessoriesQuery.isPending}
        isRefetching={accessoriesQuery.isRefetching}
        isError={accessoriesQuery.isError}
        error={accessoriesQuery.error}
        onRefresh={() => void accessoriesQuery.refetch()}
        showCosts={showCosts}
        safeBottom
        onPressAccessory={(item) =>
          router.push({
            pathname: '/accessories/[id]',
            params: { id: String(item.id), vehicleId: String(vehicleId) },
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
