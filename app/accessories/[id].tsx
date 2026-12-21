import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import type { components } from '@/api/schema';
import { canSeeArea, useAuth } from '@/auth';
import { isAccessoryRemoved } from '@/features/accessories/helpers';
import {
  downloadAndShareAttachment,
  formatFileSize,
  isInlineImageMime,
  isZipAttachment,
} from '@/features/export/downloadAttachment';
import { useAccessory, useVehicle } from '@/features/read/hooks';
import { translateError } from '@/i18n/translateError';
import { useFormatter, vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Card,
  colors,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

type Attachment = components['schemas']['Attachment'];

export default function AccessoryDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, serverUrl, token, userAgent, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string; vehicleId?: string }>();
  const accessoryId = Number(params.id);

  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const allowed = apiVersion >= 15 && canSeeArea(user, 'accessories.view');
  const showCosts = canSeeArea(user, 'costs.view');
  const showNotes = canSeeArea(user, 'notes.view');
  const showAttachments = canSeeArea(user, 'attachments.view');

  const accessoryQuery = useAccessory(accessoryId);
  const accessory = accessoryQuery.data;
  const resolvedVehicleId =
    accessory?.vehicle_id ?? (params.vehicleId ? Number(params.vehicleId) : Number.NaN);
  const vehicleQuery = useVehicle(resolvedVehicleId);
  const vehicle = vehicleQuery.data;

  if (!allowed) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: t('accessories.title') }} />
        <EmptyState title={t('accessories.noAccess')} />
      </View>
    );
  }

  if (accessoryQuery.isPending && !accessory) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('accessories.title') }} />
        <LoadingState />
      </View>
    );
  }

  const unit = vehicleDistanceUnit(vehicle);
  const removed = accessory ? isAccessoryRemoved(accessory) : false;
  const hourMeterName = (hourMeterId: number) =>
    vehicle?.hour_meters.find((m) => m.id === hourMeterId)?.name ?? t('vehicles.hourMeters');

  const hasCosts =
    showCosts &&
    accessory &&
    (accessory.part_cost_cents !== null ||
      accessory.installation_cost_cents !== null ||
      accessory.total_cents > 0);

  const attachments = showAttachments ? (accessory?.attachments ?? []) : [];
  const imageAttachments = attachments.filter((a) => isInlineImageMime(a.mime_type));
  const fileAttachments = attachments.filter((a) => !isInlineImageMime(a.mime_type));

  const handleDownloadAttachment = async (att: Attachment) => {
    if (isOffline) {
      Alert.alert(t('accessories.attachments'), t('offline.writeDisabled'));
      return;
    }
    if (!serverUrl || !token || downloadingId !== null) return;
    setDownloadingId(att.id);
    try {
      await downloadAndShareAttachment({
        serverUrl,
        token,
        userAgent,
        path: att.url,
        attachmentId: att.id,
        originalName: att.original_name,
        mimeType: att.mime_type,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message === 'SHARING_UNAVAILABLE'
          ? t('write.export.sharingUnavailable')
          : translateError(err);
      Alert.alert(t('accessories.attachments'), message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={accessoryQuery.isRefetching}
          onRefresh={() => void accessoryQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen options={{ title: accessory?.name ?? t('accessories.title') }} />
      <OfflineBanner onRetry={() => void accessoryQuery.refetch()} />

      {accessoryQuery.isError && !accessory ? (
        <ErrorState
          error={accessoryQuery.error}
          onRetry={() => void accessoryQuery.refetch()}
        />
      ) : null}

      {accessory ? (
        <>
          <Card style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <Text style={styles.heroTitle}>{accessory.name}</Text>
              <Badge
                label={removed ? t('accessories.removed') : t('accessories.fitted')}
                tone={removed ? 'neutral' : 'success'}
              />
            </View>
            {accessory.warranty_until ? (
              <View style={styles.heroBadges}>
                <Badge
                  label={
                    accessory.warranty_expired
                      ? t('accessories.warrantyExpired', {
                          date: fmt.date(accessory.warranty_until),
                        })
                      : t('accessories.warrantyUntil', {
                          date: fmt.date(accessory.warranty_until),
                        })
                  }
                  tone={accessory.warranty_expired ? 'warning' : 'info'}
                />
              </View>
            ) : null}
          </Card>

          <Card style={styles.listCard}>
            {vehicle ? (
              <ListRow
                title={t('accessories.vehicle')}
                subtitle={vehicleTitle(vehicle)}
                onPress={() =>
                  router.push({
                    pathname: '/vehicles/[id]',
                    params: { id: String(vehicle.id) },
                  })
                }
              />
            ) : null}
            {accessory.manufacturer ? (
              <ListRow
                title={t('accessories.fields.manufacturer')}
                subtitle={accessory.manufacturer}
              />
            ) : null}
            {accessory.model ? (
              <ListRow title={t('accessories.fields.model')} subtitle={accessory.model} />
            ) : null}
            {accessory.part_number ? (
              <ListRow
                title={t('accessories.fields.partNumber')}
                subtitle={accessory.part_number}
              />
            ) : null}
            {accessory.supplier ? (
              <ListRow
                title={t('accessories.fields.supplier')}
                subtitle={accessory.supplier}
              />
            ) : null}
            {accessory.purchased_on ? (
              <ListRow
                title={t('accessories.fields.purchasedOn')}
                subtitle={fmt.date(accessory.purchased_on)}
              />
            ) : null}
            <ListRow
              title={t('accessories.fields.installedOn')}
              subtitle={fmt.date(accessory.installed_on)}
            />
            {accessory.installed_odometer_km !== null ? (
              <ListRow
                title={t('accessories.fields.odometer')}
                subtitle={fmt.distance(accessory.installed_odometer_km, unit)}
              />
            ) : null}
            {accessory.installed_hours ? (
              <ListRow
                title={t('accessories.fields.hours', {
                  name: hourMeterName(accessory.installed_hours.hour_meter_id),
                })}
                subtitle={fmt.hours(accessory.installed_hours.hours)}
              />
            ) : null}
          </Card>

          {removed && accessory.removed_on ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('accessories.removal.title')}</Text>
              <Card style={styles.listCard}>
                <ListRow
                  title={t('accessories.fields.removedOn')}
                  subtitle={fmt.date(accessory.removed_on)}
                />
                {accessory.removed_odometer_km !== null &&
                accessory.removed_odometer_km !== undefined ? (
                  <ListRow
                    title={t('accessories.fields.removedOdometer')}
                    subtitle={fmt.distance(accessory.removed_odometer_km, unit)}
                  />
                ) : null}
                {accessory.removed_hours ? (
                  <ListRow
                    title={t('accessories.fields.removedHours', {
                      name: hourMeterName(accessory.removed_hours.hour_meter_id),
                    })}
                    subtitle={fmt.hours(accessory.removed_hours.hours)}
                  />
                ) : null}
                {showCosts &&
                accessory.refund_cents !== null &&
                accessory.refund_cents !== undefined ? (
                  <ListRow
                    title={t('accessories.fields.refund')}
                    subtitle={fmt.money(accessory.refund_cents)}
                  />
                ) : null}
              </Card>
            </View>
          ) : null}

          {hasCosts ? (
            <View style={styles.section} testID="accessory-costs-section">
              <Text style={styles.sectionTitle}>{t('accessories.costsSection')}</Text>
              <Card style={styles.listCard}>
                {accessory.part_cost_cents !== null ? (
                  <ListRow
                    title={t('accessories.fields.partCost')}
                    subtitle={fmt.money(accessory.part_cost_cents)}
                  />
                ) : null}
                {accessory.installation_cost_cents !== null ? (
                  <ListRow
                    title={t('accessories.fields.installationCost')}
                    subtitle={fmt.money(accessory.installation_cost_cents)}
                  />
                ) : null}
                {accessory.total_cents > 0 ? (
                  <ListRow
                    title={t('accessories.fields.totalCost')}
                    subtitle={fmt.money(accessory.total_cents)}
                  />
                ) : null}
              </Card>
            </View>
          ) : null}

          {showNotes && accessory.notes ? (
            <View style={styles.section} testID="accessory-notes-section">
              <Text style={styles.sectionTitle}>{t('accessories.fields.notes')}</Text>
              <Card>
                <RichText text={accessory.notes} style={styles.body} />
              </Card>
            </View>
          ) : null}

          {showAttachments && attachments.length > 0 ? (
            <View style={styles.section} testID="accessory-attachments-section">
              <Text style={styles.sectionTitle}>{t('accessories.attachments')}</Text>
              {imageAttachments.length > 0 ? (
                <View style={styles.photoRow}>
                  {imageAttachments.map((att) => (
                    <AuthenticatedImage
                      key={att.id}
                      path={att.url}
                      style={styles.photo}
                      accessibilityLabel={att.caption || att.original_name}
                    />
                  ))}
                </View>
              ) : null}
              {fileAttachments.length > 0 ? (
                <View style={styles.fileList}>
                  {fileAttachments.map((att) => {
                    const isZip = isZipAttachment(att.mime_type, att.original_name);
                    const displayName = att.original_name || att.caption || accessory.name;
                    const isBusy = downloadingId === att.id;
                    const metaLine = [
                      att.caption && att.caption !== displayName ? att.caption : null,
                      att.size_bytes > 0 ? formatFileSize(att.size_bytes) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Pressable
                        key={att.id}
                        onPress={() => void handleDownloadAttachment(att)}
                        disabled={downloadingId !== null}
                        accessibilityRole="button"
                        accessibilityLabel={t('specs.downloadAttachment', {
                          name: displayName,
                        })}
                        style={({ pressed }) => [
                          styles.fileRow,
                          pressed && styles.fileRowPressed,
                        ]}
                      >
                        <Ionicons
                          name={isZip ? 'archive-outline' : 'document-outline'}
                          size={22}
                          color={colors.accent}
                        />
                        <View style={styles.fileInfo}>
                          <Text style={styles.fileName} numberOfLines={1}>
                            {displayName}
                          </Text>
                          {metaLine ? (
                            <Text style={styles.fileMeta} numberOfLines={1}>
                              {metaLine}
                            </Text>
                          ) : null}
                        </View>
                        {isBusy ? (
                          <ActivityIndicator size="small" color={colors.accent} />
                        ) : (
                          <Ionicons
                            name="download-outline"
                            size={20}
                            color={colors.textSecondary}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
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
  heroCard: {
    gap: spacing.sm,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  heroTitle: {
    ...typography.title,
    color: colors.text,
    flex: 1,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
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
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photo: {
    width: 108,
    height: 108,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  fileList: {
    gap: spacing.sm,
  },
  fileRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  fileRowPressed: {
    opacity: 0.75,
  },
  fileInfo: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  fileMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
