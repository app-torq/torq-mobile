import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, useAuth } from '@/auth';
import { exportHandoverPackage } from '@/features/export/exportHandover';
import { slugifyVehicleName } from '@/features/export/exportHistory';
import { HandoverContent } from '@/features/export/HandoverContent';
import { useHandoverDocuments, useVehicle } from '@/features/read/hooks';
import { vehicleTitle } from '@/lib/useFormatter';
import {
  colors,
  ErrorState,
  LoadingState,
  OfflineBanner,
  ScreenScrollView,
  spacing,
} from '@/theme';

export default function VehicleHandoverScreen() {
  const { t, i18n } = useTranslation();
  const { user, serverUrl, token, userAgent } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const vehicleQuery = useVehicle(vehicleId);
  const documentsQuery = useHandoverDocuments(vehicleId);
  const v = vehicleQuery.data;

  if (vehicleQuery.isPending && !v) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('vehicles.handover.title') }} />
        <LoadingState />
      </View>
    );
  }

  const canViewCosts = canSeeArea(user, 'costs.view');
  const canViewNotes = canSeeArea(user, 'notes.view');

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={documentsQuery.isRefetching}
          onRefresh={() => void documentsQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: t('vehicles.handover.title') }} />
      <OfflineBanner onRetry={() => void documentsQuery.refetch()} />

      {vehicleQuery.isError && !v ? (
        <ErrorState error={vehicleQuery.error} onRetry={() => void vehicleQuery.refetch()} />
      ) : null}

      {v ? (
        <HandoverContent
          documents={documentsQuery.data ?? []}
          isLoading={documentsQuery.isPending && !documentsQuery.data}
          isError={documentsQuery.isError && !documentsQuery.data}
          error={documentsQuery.error}
          onRetry={() => void documentsQuery.refetch()}
          canViewCosts={canViewCosts}
          canViewNotes={canViewNotes}
          hasPhoto={Boolean(v.avatar_url)}
          isOffline={isOffline}
          onDownload={async (selection) => {
            if (!serverUrl || !token) return;
            await exportHandoverPackage({
              serverUrl,
              token,
              userAgent,
              vehicleId: v.id,
              vehicleSlug: slugifyVehicleName(vehicleTitle(v)),
              includeCosts: selection.includeCosts,
              includeNotes: selection.includeNotes,
              includePhoto: selection.includePhoto,
              attachmentIds: selection.attachmentIds,
              libraryDocumentIds: selection.libraryDocumentIds,
              language: i18n.language,
            });
          }}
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
