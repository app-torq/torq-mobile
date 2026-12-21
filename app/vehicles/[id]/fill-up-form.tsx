import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, useAuth } from '@/auth';
import { FillUpForm } from '@/features/fuel/FillUpForm';
import type { FillUpInput } from '@/features/fuel/helpers';
import { useFillUp, useVehicle, useVehicleFillUps } from '@/features/read/hooks';
import { useCreateFillUp, useUpdateFillUp } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { prefsFromUser, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import { colors, ErrorState, LoadingState, ScreenScrollView, spacing } from '@/theme';

export default function FillUpFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string; fillUpId?: string }>();
  const vehicleId = Number(params.id);
  const fillUpId = params.fillUpId ? Number(params.fillUpId) : undefined;
  const isEditing = fillUpId !== undefined && Number.isFinite(fillUpId);

  const vehicleQuery = useVehicle(vehicleId);
  const fillUpsQuery = useVehicleFillUps(vehicleId);
  const fillUpQuery = useFillUp(fillUpId ?? Number.NaN, { enabled: isEditing });
  const createFillUp = useCreateFillUp(vehicleId);
  const updateFillUp = useUpdateFillUp(vehicleId, fillUpId ?? 0);

  const [serverError, setServerError] = useState<string | null>(null);

  const v = vehicleQuery.data;
  const cachedFromList = isEditing
    ? fillUpsQuery.data?.items.find((item) => item.id === fillUpId)
    : undefined;
  const fillUp = isEditing ? (fillUpQuery.data ?? cachedFromList) : null;
  const title = isEditing ? t('fuel.edit') : t('fuel.add');

  if ((vehicleQuery.isPending && !v) || (isEditing && fillUpQuery.isPending && !fillUp)) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title }} />
        <LoadingState />
      </View>
    );
  }

  if (isEditing && fillUpQuery.isError && !fillUp) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title }} />
        <ErrorState
          error={fillUpQuery.error}
          onRetry={() => void fillUpQuery.refetch()}
        />
      </View>
    );
  }

  const isSaving = isEditing ? updateFillUp.isPending : createFillUp.isPending;

  const handleSubmit = async (body: FillUpInput) => {
    setServerError(null);
    try {
      if (isEditing) {
        await updateFillUp.mutateAsync(body);
      } else {
        await createFillUp.mutateAsync(body);
      }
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
        <FillUpForm
          key={fillUp ? `${fillUp.id}:${fillUp.updated_at}` : 'new'}
          fillUp={fillUp ?? null}
          hasOdometer={v?.has_odometer ?? true}
          currentOdometerKm={v?.current_odometer_km ?? 0}
          distanceUnit={vehicleDistanceUnit(v)}
          prefs={prefsFromUser(user)}
          fmt={fmt}
          showCosts={canSeeArea(user, 'costs.view')}
          showNotes={canSeeArea(user, 'notes.view')}
          isOffline={isOffline}
          isSaving={isSaving}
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
