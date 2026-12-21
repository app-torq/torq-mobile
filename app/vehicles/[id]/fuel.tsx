import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { FuelListContent } from '@/features/fuel/FuelListContent';
import type { FillUp } from '@/features/fuel/helpers';
import { useVehicle, useVehicleFillUps } from '@/features/read/hooks';
import { useDeleteFillUp, useSetFuelLogging } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  colors,
  ErrorState,
  LoadingState,
  OfflineBanner,
  ScreenScrollView,
  spacing,
} from '@/theme';

export default function VehicleFuelScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const fillUpsQuery = useVehicleFillUps(vehicleId);
  const setFuelLogging = useSetFuelLogging(vehicleId);
  const deleteFillUp = useDeleteFillUp(vehicleId);

  const [toggleError, setToggleError] = useState<string | null>(null);

  const v = vehicleQuery.data;
  const data = fillUpsQuery.data;

  const isRefreshing = vehicleQuery.isRefetching || fillUpsQuery.isRefetching;
  const handleRefresh = () => {
    void vehicleQuery.refetch();
    void fillUpsQuery.refetch();
  };

  if ((vehicleQuery.isPending && !v) || (fillUpsQuery.isPending && !data)) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('fuel.title') }} />
        <LoadingState />
      </View>
    );
  }

  if (fillUpsQuery.isError && !data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('fuel.title') }} />
        <OfflineBanner onRetry={handleRefresh} />
        <ErrorState error={fillUpsQuery.error} onRetry={handleRefresh} />
      </View>
    );
  }

  const handleToggleFuelLogging = (enabled: boolean) => {
    setToggleError(null);
    void setFuelLogging.mutateAsync(enabled).catch((err: unknown) => {
      setToggleError(translateError(err));
    });
  };

  const handleDelete = (fillUp: FillUp) => {
    Alert.alert(
      t('fuel.deleteTitle'),
      t('fuel.deleteBody', { date: fmt.date(fillUp.fill_date) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            void deleteFillUp.mutateAsync(fillUp.id).catch((err: unknown) => {
              Alert.alert(t('fuel.title'), translateError(err));
            });
          },
        },
      ],
    );
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('fuel.title') }} />
      <OfflineBanner onRetry={handleRefresh} />

      {data ? (
        <FuelListContent
          items={data.items}
          summary={data.summary}
          hasOdometer={v?.has_odometer ?? true}
          distanceUnit={vehicleDistanceUnit(v)}
          fuelLogging={Boolean(v?.fuel_logging)}
          canManageFuelLogging={hasUserPermission(user, 'fuel_logging.manage', v)}
          canWrite={hasUserPermission(user, 'fuel.write', v)}
          canDelete={hasUserPermission(user, 'fuel.delete', v)}
          showCosts={canSeeArea(user, 'costs.view')}
          showNotes={canSeeArea(user, 'notes.view')}
          isOffline={isOffline}
          isTogglingLogging={setFuelLogging.isPending}
          toggleError={toggleError}
          fmt={fmt}
          onToggleFuelLogging={handleToggleFuelLogging}
          onAdd={() =>
            router.push({
              pathname: '/vehicles/[id]/fill-up-form',
              params: { id: String(vehicleId) },
            })
          }
          onEdit={(fillUp) =>
            router.push({
              pathname: '/vehicles/[id]/fill-up-form',
              params: { id: String(vehicleId), fillUpId: String(fillUp.id) },
            })
          }
          onDelete={handleDelete}
        />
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
});
