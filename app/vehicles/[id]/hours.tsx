import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { useVehicle } from '@/features/read/hooks';
import { HoursForm } from '@/features/write/HoursForm';
import { useUpdateHours } from '@/features/write/mutations';
import { prefsFromUser } from '@/lib/useFormatter';
import {
  colors,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenScrollView,
  SelectModal,
  spacing,
} from '@/theme';

export default function HoursUpdateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const updateHours = useUpdateHours(vehicleId);
  const [selectedMeterId, setSelectedMeterId] = useState<number | null>(null);

  if (vehicleQuery.isPending && !vehicleQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.hours.title') }} />
        <LoadingState />
      </View>
    );
  }

  const v = vehicleQuery.data;
  const prefs = prefsFromUser(user);
  const meters = v?.hour_meters ?? [];
  const activeMeter =
    meters.find((m) => m.id === selectedMeterId) ?? meters[0] ?? null;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('write.hours.title') }} />
      <ScreenScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {vehicleQuery.isError && !v ? (
          <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
        ) : null}

        {v && meters.length === 0 ? (
          <EmptyState title={t('common.none')} />
        ) : null}

        {meters.length > 1 && activeMeter ? (
          <SelectModal
            label={t('write.hours.meterLabel')}
            placeholder={t('write.hours.meterLabel')}
            value={activeMeter.id}
            options={meters.map((m) => ({ value: m.id, label: m.name }))}
            searchable={false}
            onSelect={setSelectedMeterId}
          />
        ) : null}

        {activeMeter ? (
          <HoursForm
            key={activeMeter.id}
            meterName={activeMeter.name}
            currentHours={activeMeter.current_hours}
            numberFormat={prefs.numberFormat}
            isOffline={isOffline}
            onSubmit={async (payload) => {
              await updateHours.mutateAsync({
                meterId: activeMeter.id,
                ...payload,
              });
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
