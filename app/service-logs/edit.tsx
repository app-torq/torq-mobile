import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import {
  useServiceCategories,
  useServiceItemDefaults,
  useServiceLog,
  useVehicle,
} from '@/features/read/hooks';
import { useUpdateServiceLog } from '@/features/write/mutations';
import { ServiceLogForm } from '@/features/write/ServiceLogForm';
import { prefsFromUser } from '@/lib/useFormatter';
import { colors, ErrorState, LoadingState, useMarkdownHint } from '@/theme';

export default function EditServiceLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const logId = Number(params.id);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  const logQuery = useServiceLog(logId);
  const log = logQuery.data;
  const vehicleQuery = useVehicle(log?.vehicle_id ?? Number.NaN);
  const categoriesQuery = useServiceCategories();
  const defaultsQuery = useServiceItemDefaults(log?.vehicle_id ?? Number.NaN, log?.id);
  const updateLog = useUpdateServiceLog(logId);
  const prefs = prefsFromUser(user);
  const markdownHint = useMarkdownHint();

  if (
    (logQuery.isPending && !log) ||
    (log && vehicleQuery.isPending && !vehicleQuery.data) ||
    (categoriesQuery.isPending && !categoriesQuery.data)
  ) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.serviceLog.editTitle') }} />
        <LoadingState />
      </View>
    );
  }

  if (logQuery.isError && !log) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.serviceLog.editTitle') }} />
        <ErrorState error={logQuery.error} onRetry={() => void logQuery.refetch()} />
      </View>
    );
  }

  if (!log) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.serviceLog.editTitle') }} />
        <LoadingState />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('write.serviceLog.editTitle') }} />
      <ServiceLogForm
        key={log.id}
        existingLog={log}
        vehicle={vehicleQuery.data}
        categories={categoriesQuery.data ?? []}
        defaults={defaultsQuery.data}
        apiVersion={apiVersion}
        prefs={prefs}
        markdownHint={markdownHint}
        isOffline={isOffline}
        isPending={updateLog.isPending}
        onSubmit={(body) => updateLog.mutateAsync(body)}
        onSaved={() => {
          router.back();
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
