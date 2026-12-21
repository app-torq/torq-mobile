import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  useTyreSets,
  useTyreSpareWheel,
  useTyreSwaps,
  useVehicle,
} from '@/features/read/hooks';
import {
  groupTyreSets,
  mountedStatusKey,
  SPARE_WHEEL_MIN_API_VERSION,
  treadTone,
  tyreSeasonLabel,
  tyreSwapAxleLabel,
  type TyreSet,
} from '@/features/tyres/helpers';
import { SpareWheelCard } from '@/features/tyres/SpareWheelCard';
import { useDeleteTyreSpareWheel } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function VehicleTyresScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const supportsSpareWheel = apiVersion >= SPARE_WHEEL_MIN_API_VERSION;

  const vehicleQuery = useVehicle(vehicleId);
  const setsQuery = useTyreSets(vehicleId);
  const swapsQuery = useTyreSwaps(vehicleId);
  const spareWheelQuery = useTyreSpareWheel(vehicleId);
  const deleteSpareWheel = useDeleteTyreSpareWheel(vehicleId);

  const v = vehicleQuery.data;
  const unit = vehicleDistanceUnit(v);
  const canWrite = hasUserPermission(user, 'tyres.write', v);
  const canDelete = hasUserPermission(user, 'tyres.delete', v);
  const showServiceLogs = canSeeArea(user, 'service_logs.view');
  const showCosts = canSeeArea(user, 'costs.view');
  const showNotes = canSeeArea(user, 'notes.view');

  const isRefreshing =
    setsQuery.isRefetching || swapsQuery.isRefetching || spareWheelQuery.isRefetching;
  const handleRefresh = () => {
    void setsQuery.refetch();
    void swapsQuery.refetch();
    if (supportsSpareWheel) {
      void spareWheelQuery.refetch();
    }
  };

  const handleDeleteSpareWheel = () => {
    Alert.alert(t('tyres.spare.deleteTitle'), t('tyres.spare.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void deleteSpareWheel.mutateAsync().catch((err: unknown) => {
            Alert.alert(t('tyres.spare.title'), translateError(err));
          });
        },
      },
    ]);
  };

  if (setsQuery.isPending && !setsQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tyres.title') }} />
        <LoadingState />
      </View>
    );
  }

  const sets = setsQuery.data ?? [];
  const swaps = swapsQuery.data ?? [];
  const { mounted, stored, retired } = groupTyreSets(sets);

  const renderSetCard = (set: TyreSet) => {
    const brandModel = [set.brand, set.model].filter(Boolean).join(' ');
    const sizeText =
      set.size_rear && set.size_rear !== set.size_front
        ? `${set.size_front} / ${set.size_rear}`
        : set.size_front;
    const subtitleParts = [
      brandModel || null,
      sizeText || null,
      !set.mounted && set.storage_location ? set.storage_location : null,
    ].filter(Boolean);

    const minTread = set.latest_tread?.min_depth_mm ?? null;
    const tone = treadTone(minTread, set.season);

    return (
      <Pressable
        key={set.id}
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/tyre-sets/[id]',
            params: { id: String(set.id), vehicleId: String(vehicleId) },
          })
        }
        style={({ pressed }) => [pressed && styles.pressed]}
        testID={`tyre-set-card-${set.id}`}
      >
        <Card style={styles.setCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.setName} numberOfLines={2}>
              {set.name}
            </Text>
            <View style={styles.badgeRow}>
              <Badge label={tyreSeasonLabel(set.season, t)} tone="neutral" />
              {set.mounted ? (
                <Badge label={t(mountedStatusKey(set.mounted_axle))} tone="success" />
              ) : set.retired ? (
                <Badge label={t('tyres.status.retired')} tone="neutral" />
              ) : null}
            </View>
          </View>

          {subtitleParts.length > 0 ? (
            <Text style={styles.setSubtitle}>{subtitleParts.join(' · ')}</Text>
          ) : null}

          <View style={styles.metricsRow}>
            {set.distance_km !== null ? (
              <Text style={styles.metricText}>
                {t('tyres.distance', { distance: fmt.distance(set.distance_km, unit) })}
              </Text>
            ) : null}
            {minTread !== null ? (
              <Badge
                label={t('tyres.tread.minDepth', {
                  depth: fmt.lengthRange(minTread, null, 'sag'),
                })}
                tone={tone}
              />
            ) : null}
          </View>
        </Card>
      </Pressable>
    );
  };

  const renderGroup = (title: string, groupSets: TyreSet[]) => {
    if (groupSets.length === 0) return null;
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.cardList}>{groupSets.map(renderSetCard)}</View>
      </View>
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
      <Stack.Screen options={{ title: t('tyres.title') }} />
      <OfflineBanner onRetry={handleRefresh} />

      {setsQuery.isError && !setsQuery.data ? (
        <ErrorState error={setsQuery.error} onRetry={handleRefresh} />
      ) : null}

      {canWrite && sets.length > 0 ? (
        <Button
          label={t('tyres.swaps.add')}
          disabled={isOffline}
          onPress={() =>
            router.push({
              pathname: '/vehicles/[id]/tyre-swap',
              params: { id: String(vehicleId) },
            })
          }
          testID="tyres-log-swap-button"
        />
      ) : null}

      {setsQuery.data ? (
        sets.length === 0 ? (
          <EmptyState title={t('tyres.emptyTitle')} subtitle={t('tyres.emptySubtitle')} />
        ) : (
          <>
            {renderGroup(t('tyres.sections.mounted'), mounted)}
            {renderGroup(t('tyres.sections.stored'), stored)}
            {renderGroup(t('tyres.sections.retired'), retired)}
          </>
        )
      ) : null}

      {supportsSpareWheel ? (
        spareWheelQuery.isError && spareWheelQuery.data === undefined ? (
          <ErrorState
            error={spareWheelQuery.error}
            onRetry={() => void spareWheelQuery.refetch()}
          />
        ) : spareWheelQuery.data !== undefined ? (
          <SpareWheelCard
            spareWheel={spareWheelQuery.data}
            distanceUnit={unit}
            fmt={fmt}
            showCosts={showCosts}
            showNotes={showNotes}
            canWrite={canWrite}
            canDelete={canDelete}
            isOffline={isOffline}
            isDeleting={deleteSpareWheel.isPending}
            onEdit={() =>
              router.push({
                pathname: '/vehicles/[id]/spare-wheel',
                params: { id: String(vehicleId) },
              })
            }
            onDelete={handleDeleteSpareWheel}
          />
        ) : null
      ) : null}

      {swaps.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('tyres.swaps.title')}</Text>
          <View style={styles.cardList}>
            {swaps.map((swap) => {
              const axleLabel = tyreSwapAxleLabel(swap.axle, t);
              return (
                <Card key={swap.id} style={styles.swapCard}>
                  <View style={styles.swapHeader}>
                    <View style={styles.swapHeaderLeft}>
                      <Text style={styles.swapDate}>{fmt.date(swap.swapped_on)}</Text>
                      {axleLabel ? <Badge label={axleLabel} tone="info" /> : null}
                    </View>
                    {swap.odometer_km !== null ? (
                      <Text style={styles.swapOdo}>{fmt.distance(swap.odometer_km, unit)}</Text>
                    ) : null}
                  </View>
                  {swap.mounted_set_name ? (
                    <Text style={styles.swapLine}>
                      {t('tyres.swaps.mountedLabel', { name: swap.mounted_set_name })}
                    </Text>
                  ) : null}
                  {swap.unmounted_set_name ? (
                    <Text style={styles.swapLineSecondary}>
                      {t('tyres.swaps.unmountedLabel', { name: swap.unmounted_set_name })}
                    </Text>
                  ) : null}
                  {showServiceLogs && swap.service_log_id != null ? (
                    <Pressable
                      accessibilityRole="link"
                      onPress={() =>
                        router.push({
                          pathname: '/service-logs/[id]',
                          params: { id: String(swap.service_log_id) },
                        })
                      }
                      style={({ pressed }) => [styles.serviceLink, pressed && styles.pressed]}
                      testID={`tyre-swap-service-link-${swap.id}`}
                    >
                      <Ionicons name="document-text-outline" size={16} color={colors.accent} />
                      <Text style={styles.serviceLinkText}>{t('tyres.swaps.serviceLogLink')}</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.accent} />
                    </Pressable>
                  ) : null}
                  {swap.notes ? <RichText text={swap.notes} style={styles.swapNotes} /> : null}
                </Card>
              );
            })}
          </View>
        </View>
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
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cardList: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.8,
  },
  setCard: {
    minHeight: touchTarget.min,
    gap: spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  setName: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  setSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metricText: {
    ...typography.caption,
    color: colors.text,
  },
  swapCard: {
    gap: spacing.xs,
    borderRadius: radius.md,
  },
  swapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swapHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flex: 1,
  },
  swapDate: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  swapOdo: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  swapLine: {
    ...typography.body,
    color: colors.text,
  },
  swapLineSecondary: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  swapNotes: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  serviceLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget.min,
    marginTop: spacing.xs,
  },
  serviceLinkText: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
});
