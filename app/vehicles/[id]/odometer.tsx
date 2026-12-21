import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { useVehicle } from '@/features/read/hooks';
import { OdometerForm } from '@/features/write/OdometerForm';
import { useUpdateOdometer } from '@/features/write/mutations';
import { prefsFromUser, vehicleDistanceUnit } from '@/lib/useFormatter';
import { colors, ErrorState, LoadingState, ScreenScrollView, spacing } from '@/theme';

export default function OdometerUpdateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const updateOdometer = useUpdateOdometer(vehicleId);

  if (vehicleQuery.isPending && !vehicleQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.odometer.title') }} />
        <LoadingState />
      </View>
    );
  }

  const v = vehicleQuery.data;
  const prefs = prefsFromUser(user);
  const unit = vehicleDistanceUnit(v);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('write.odometer.title') }} />
      <ScreenScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {vehicleQuery.isError && !v ? (
          <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
        ) : null}

        {v ? (
          <OdometerForm
            currentOdometerKm={v.current_odometer_km}
            unit={unit}
            numberFormat={prefs.numberFormat}
            isOffline={isOffline}
            onSubmit={async (payload) => {
              await updateOdometer.mutateAsync(payload);
              router.back();
            }}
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
