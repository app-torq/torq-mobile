import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { hasUserPermission, useAuth } from '@/auth';
import {
  useServiceCategories,
  useServiceItemDefaults,
  useVehicle,
  useVehicles,
} from '@/features/read/hooks';
import { useCreateServiceLog } from '@/features/write/mutations';
import { ServiceLogForm } from '@/features/write/ServiceLogForm';
import { prefsFromUser } from '@/lib/useFormatter';
import { colors, LoadingState, useMarkdownHint } from '@/theme';

export default function NewServiceLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const initialVehicleId = params.vehicleId ? Number(params.vehicleId) : null;
  const hasFixedVehicle = initialVehicleId !== null && Number.isFinite(initialVehicleId);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  const vehiclesQuery = useVehicles();
  const writableVehicles = useMemo(
    () =>
      (vehiclesQuery.data ?? []).filter(
        (v) => !v.archived && hasUserPermission(user, 'service_logs.write', v),
      ),
    [vehiclesQuery.data, user],
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(
    hasFixedVehicle ? initialVehicleId : null,
  );
  const effectiveVehicleId = hasFixedVehicle
    ? initialVehicleId
    : (selectedVehicleId ?? writableVehicles[0]?.id ?? null);

  const vehicleQuery = useVehicle(effectiveVehicleId ?? Number.NaN);
  const categoriesQuery = useServiceCategories();
  const defaultsQuery = useServiceItemDefaults(effectiveVehicleId ?? Number.NaN);
  const createLog = useCreateServiceLog();
  const prefs = prefsFromUser(user);
  const markdownHint = useMarkdownHint();

  if (
    (hasFixedVehicle && vehicleQuery.isPending && !vehicleQuery.data) ||
    (!hasFixedVehicle && vehiclesQuery.isPending && !vehiclesQuery.data)
  ) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.serviceLog.newTitle') }} />
        <LoadingState />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('write.serviceLog.newTitle') }} />
      <ServiceLogForm
        vehicle={vehicleQuery.data}
        writableVehicles={hasFixedVehicle ? undefined : writableVehicles}
        selectedVehicleId={effectiveVehicleId}
        onSelectVehicle={hasFixedVehicle ? undefined : setSelectedVehicleId}
        categories={categoriesQuery.data ?? []}
        defaults={defaultsQuery.data}
        apiVersion={apiVersion}
        prefs={prefs}
        markdownHint={markdownHint}
        isOffline={isOffline}
        isPending={createLog.isPending}
        onSubmit={(body) => createLog.mutateAsync(body)}
        onSaved={(logId) => {
          router.replace({
            pathname: '/service-logs/[id]',
            params: { id: String(logId) },
          });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
