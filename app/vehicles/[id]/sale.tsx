import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useVehicle } from '@/features/read/hooks';
import { SaleForm } from '@/features/sale/SaleForm';
import { useSetVehicleSale } from '@/features/write/mutations';
import { prefsFromUser, vehicleDistanceUnit } from '@/lib/useFormatter';
import { colors, ErrorState, LoadingState, ScreenScrollView, spacing } from '@/theme';

export default function VehicleSaleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const setSale = useSetVehicleSale(vehicleId);

  const v = vehicleQuery.data;
  const title = v?.sale ? t('vehicles.sale.correctTitle') : t('vehicles.sale.title');

  if (vehicleQuery.isPending && !v) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title }} />
        <LoadingState />
      </View>
    );
  }

  const prefs = prefsFromUser(user);
  const unit = vehicleDistanceUnit(v);
  const canViewCosts = canSeeArea(user, 'costs.view');
  const canExport = hasUserPermission(user, 'history.export', v);
  const currencyLabel = prefs.currencySymbol || prefs.currencyCode;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title }} />
      <ScreenScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {vehicleQuery.isError && !v ? (
          <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
        ) : null}

        {v ? (
          <SaleForm
            hasOdometer={v.has_odometer}
            currentOdometerKm={v.current_odometer_km}
            unit={unit}
            initialSale={v.sale ?? null}
            canViewCosts={canViewCosts}
            canExport={canExport}
            currencyLabel={currencyLabel}
            numberFormat={prefs.numberFormat}
            isOffline={isOffline}
            onSubmit={async (payload) => {
              await setSale.mutateAsync(payload);
            }}
            onClose={() => router.back()}
            onOpenHandover={() =>
              router.replace({
                pathname: '/vehicles/[id]/handover',
                params: { id: String(v.id) },
              })
            }
          />
        ) : null}
      </ScreenScrollView>
    </KeyboardAvoidingView>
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
