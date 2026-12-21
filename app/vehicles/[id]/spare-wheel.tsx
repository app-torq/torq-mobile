import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, useAuth } from '@/auth';
import { useTyreSpareWheel, useVehicle } from '@/features/read/hooks';
import type { TyreSpareWheelInput } from '@/features/tyres/helpers';
import { SpareWheelForm } from '@/features/tyres/SpareWheelForm';
import { useSaveTyreSpareWheel } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { prefsFromUser, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import { colors, ErrorState, LoadingState, ScreenScrollView, spacing } from '@/theme';

export default function SpareWheelScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const spareWheelQuery = useTyreSpareWheel(vehicleId);
  const saveSpareWheel = useSaveTyreSpareWheel(vehicleId);

  const [serverError, setServerError] = useState<string | null>(null);

  const v = vehicleQuery.data;
  const spareWheel = spareWheelQuery.data;
  const title = spareWheel ? t('tyres.spare.edit') : t('tyres.spare.add');

  if (
    (vehicleQuery.isPending && !v) ||
    (spareWheelQuery.isPending && spareWheel === undefined)
  ) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tyres.spare.title') }} />
        <LoadingState />
      </View>
    );
  }

  if (spareWheelQuery.isError && spareWheel === undefined) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tyres.spare.title') }} />
        <ErrorState
          error={spareWheelQuery.error}
          onRetry={() => void spareWheelQuery.refetch()}
        />
      </View>
    );
  }

  const handleSubmit = async (body: TyreSpareWheelInput) => {
    setServerError(null);
    try {
      await saveSpareWheel.mutateAsync(body);
      router.back();
    } catch (err) {
      setServerError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title }} />
      <ScreenScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SpareWheelForm
          key={spareWheel?.updated_at ?? 'new'}
          spareWheel={spareWheel ?? null}
          distanceUnit={vehicleDistanceUnit(v)}
          prefs={prefsFromUser(user)}
          fmt={fmt}
          showCosts={canSeeArea(user, 'costs.view')}
          showNotes={canSeeArea(user, 'notes.view')}
          isOffline={isOffline}
          isSaving={saveSpareWheel.isPending}
          serverError={serverError}
          onSubmit={handleSubmit}
        />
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
  },
});
