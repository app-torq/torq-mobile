import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import { useServiceCategories, useServiceLog, useVehicle } from '@/features/read/hooks';
import { categoryName, itemLabel } from '@/features/read/labels';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { axleLabel } from '@/features/write/serviceItemDefaults';
import { safeQuantityUnit, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  Card,
  colors,
  ErrorState,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

export default function ServiceLogDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const params = useLocalSearchParams<{ id: string }>();
  const logId = Number(params.id);

  const logQuery = useServiceLog(logId);
  const log = logQuery.data;
  const vehicleQuery = useVehicle(log?.vehicle_id ?? Number.NaN);
  const categoriesQuery = useServiceCategories();
  const showAttachments = canSeeArea(user, 'attachments.view');

  if (logQuery.isPending && !log) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('logbook.entryTitle') }} />
        <LoadingState />
      </View>
    );
  }

  const unit = vehicleDistanceUnit(vehicleQuery.data);

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={logQuery.isRefetching}
          onRefresh={() => void logQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Stack.Screen
        options={{
          title: log ? fmt.date(log.service_date) : t('logbook.entryTitle'),
        }}
      />
      <OfflineBanner onRetry={() => void logQuery.refetch()} />

      {logQuery.isError && !log ? (
        <ErrorState error={logQuery.error} onRetry={() => void logQuery.refetch()} />
      ) : null}

      {log ? (
        <>
          {hasUserPermission(user, 'service_logs.write', vehicleQuery.data) ? (
            <Button
              label={t('common.edit')}
              variant="secondary"
              disabled={isOffline}
              onPress={() =>
                router.push({
                  pathname: '/service-logs/edit',
                  params: { id: String(log.id) },
                })
              }
              testID="service-log-edit-button"
            />
          ) : null}

          <Card style={styles.listCard}>
            <ListRow title={t('logbook.entryTitle')} subtitle={fmt.date(log.service_date)} />
            {log.odometer_recorded ? (
              <ListRow
                title={t('vehicles.odometer')}
                subtitle={fmt.distance(log.odometer_km, unit)}
              />
            ) : null}
            {log.total_cents > 0 ? (
              <ListRow
                title={t('logbook.totalCost')}
                subtitle={fmt.money(log.total_cents)}
              />
            ) : null}
            {log.extra_cost_cents > 0 ? (
              <ListRow
                title={log.extra_cost_label || t('logbook.extraCost')}
                subtitle={fmt.money(log.extra_cost_cents)}
              />
            ) : null}
          </Card>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('logbook.itemsSection')}</Text>
            <View style={styles.itemList}>
              {log.items.map((item) => {
                const title = itemLabel(
                  categoryName(item.category_id, categoriesQuery.data, t),
                  item.name,
                );
                const axleText = axleLabel(item.axle, t);
                const details = [
                  item.brand,
                  item.specification,
                  item.quantity_ml !== null
                    ? fmt.quantity(item.quantity_ml, safeQuantityUnit(item.quantity_unit))
                    : null,
                  item.oem_part_number ? t('logbook.oemPart', { part: item.oem_part_number }) : null,
                  item.aftermarket_part_number
                    ? t('logbook.aftermarketPart', { part: item.aftermarket_part_number })
                    : null,
                ].filter(Boolean);

                return (
                  <Card key={item.id} style={styles.itemCard}>
                    <View style={styles.itemHeader}>
                      <View style={styles.itemTitleRow}>
                        <Text style={styles.itemTitle}>{title}</Text>
                        {axleText ? <Badge label={axleText} /> : null}
                      </View>
                      {item.cost_cents !== null ? (
                        <Text style={styles.itemCost}>{fmt.money(item.cost_cents)}</Text>
                      ) : null}
                    </View>
                    {details.length > 0 ? (
                      <Text style={styles.itemDetails}>{details.join(' · ')}</Text>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          </View>

          {log.notes ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('logbook.notesSection')}</Text>
              <Card>
                <RichText text={log.notes} style={styles.body} />
              </Card>
            </View>
          ) : null}

          {showAttachments && log.attachments && log.attachments.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('logbook.attachmentsSection')}</Text>
              <View style={styles.photoRow}>
                {log.attachments
                  .filter((a) => a.mime_type.startsWith('image/'))
                  .map((att) => (
                    <AuthenticatedImage
                      key={att.id}
                      path={att.url}
                      style={styles.photo}
                      accessibilityLabel={att.caption || att.original_name}
                    />
                  ))}
              </View>
            </View>
          ) : null}

          {hasUserPermission(user, 'service_logs.write', vehicleQuery.data) ? (
            <PhotoPickerSection
              endpoint={`/service-logs/${log.id}/attachments`}
              onUploaded={() => void logQuery.refetch()}
            />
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
  itemList: {
    gap: spacing.sm,
  },
  itemCard: {
    gap: spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemTitleRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itemTitle: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  itemCost: {
    ...typography.bodyStrong,
    color: colors.accent,
  },
  itemDetails: {
    ...typography.caption,
    color: colors.textSecondary,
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
});
