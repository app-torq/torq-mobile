import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import type { components } from '@/api/schema';
import { canSeeArea, hasUserPermission, useAuth } from '@/auth';
import {
  downloadAndShareAttachment,
  formatFileSize,
  isInlineImageMime,
  isZipAttachment,
} from '@/features/export/downloadAttachment';
import { useTyreSet, useTyreTread, useVehicle } from '@/features/read/hooks';
import {
  formatTreadPositions,
  mountedStatusKey,
  parseTreadInputMm,
  treadTone,
  tyreSeasonLabel,
  tyreSetCostSummary,
} from '@/features/tyres/helpers';
import { todayIsoDate, useCreateTyreTread } from '@/features/write/mutations';
import { PhotoPickerSection } from '@/features/write/PhotoPickerSection';
import { translateError } from '@/i18n/translateError';
import { distanceField, readDistance } from '@/lib/format';
import { prefsFromUser, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  AuthenticatedImage,
  Badge,
  Button,
  Card,
  colors,
  EmptyState,
  ErrorState,
  Field,
  ListRow,
  LoadingState,
  OfflineBanner,
  radius,
  RichText,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
  useMarkdownHint,
} from '@/theme';

type Attachment = components['schemas']['Attachment'];

export default function TyreSetDetailScreen() {
  const { t } = useTranslation();
  const { user, serverUrl, token, userAgent, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ id: string; vehicleId?: string }>();
  const tyreSetId = Number(params.id);

  const setQuery = useTyreSet(tyreSetId);
  const treadQuery = useTyreTread(tyreSetId);
  const tyreSet = setQuery.data;
  const resolvedVehicleId = tyreSet?.vehicle_id ?? (params.vehicleId ? Number(params.vehicleId) : Number.NaN);
  const vehicleQuery = useVehicle(resolvedVehicleId);
  const createTread = useCreateTyreTread(tyreSetId, resolvedVehicleId);

  const v = vehicleQuery.data;
  const prefs = prefsFromUser(user);
  const distUnit = vehicleDistanceUnit(v);
  const lengthUnit = prefs.lengthUnit ?? 'mm';
  const isMoto = v?.vehicle_type === 'motorcycle';
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const canWrite = hasUserPermission(user, 'tyres.write', v);
  const showCosts = canSeeArea(user, 'costs.view');
  const showNotes = canSeeArea(user, 'notes.view');
  const showAttachments = canSeeArea(user, 'attachments.view');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const initialOdoField = useMemo(
    () => distanceField(v?.current_odometer_km ?? 0, distUnit, prefs.numberFormat),
    [v?.current_odometer_km, distUnit, prefs.numberFormat],
  );

  const [showForm, setShowForm] = useState(false);
  const [measuredOn, setMeasuredOn] = useState(todayIsoDate());
  const [odometerText, setOdometerText] = useState<string | null>(null);
  const [fl, setFl] = useState('');
  const [fr, setFr] = useState('');
  const [rl, setRl] = useState('');
  const [rr, setRr] = useState('');
  const [front, setFront] = useState('');
  const [rear, setRear] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const isRefreshing = setQuery.isRefetching || treadQuery.isRefetching;
  const handleRefresh = () => {
    void setQuery.refetch();
    void treadQuery.refetch();
  };

  if (setQuery.isPending && !tyreSet) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tyres.title') }} />
        <LoadingState />
      </View>
    );
  }

  const currentOdoValue = odometerText ?? initialOdoField.text;
  const treadItems = treadQuery.data ?? [];
  const costs = tyreSet && showCosts ? tyreSetCostSummary(tyreSet) : null;
  const attachments = showAttachments ? (tyreSet?.attachments ?? []) : [];
  const imageAttachments = attachments.filter((a) => isInlineImageMime(a.mime_type));
  const fileAttachments = attachments.filter((a) => !isInlineImageMime(a.mime_type));

  const handleDownloadAttachment = async (att: Attachment) => {
    if (isOffline) {
      Alert.alert(t('tyres.attachments'), t('offline.writeDisabled'));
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
      Alert.alert(t('tyres.attachments'), message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveTread = async () => {
    setFormError(null);

    const parsed = isMoto
      ? {
          front_mm: parseTreadInputMm(front, lengthUnit, prefs.numberFormat),
          rear_mm: parseTreadInputMm(rear, lengthUnit, prefs.numberFormat),
        }
      : {
          front_left_mm: parseTreadInputMm(fl, lengthUnit, prefs.numberFormat),
          front_right_mm: parseTreadInputMm(fr, lengthUnit, prefs.numberFormat),
          rear_left_mm: parseTreadInputMm(rl, lengthUnit, prefs.numberFormat),
          rear_right_mm: parseTreadInputMm(rr, lengthUnit, prefs.numberFormat),
        };

    const values = Object.values(parsed);
    if (values.some((val) => val === undefined)) {
      setFormError(t('tyres.tread.invalidValue'));
      return;
    }
    if (values.every((val) => val === null)) {
      setFormError(t('tyres.tread.needValue'));
      return;
    }

    const odometerKm = v?.has_odometer
      ? readDistance(currentOdoValue, initialOdoField, distUnit, prefs.numberFormat)
      : undefined;

    try {
      await createTread.mutateAsync({
        measured_on: measuredOn.trim() || todayIsoDate(),
        odometer_km: odometerKm,
        ...parsed,
        notes: notes.trim(),
      });
      setFl('');
      setFr('');
      setRl('');
      setRr('');
      setFront('');
      setRear('');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setFormError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
          />
        }
      >
        <Stack.Screen options={{ title: tyreSet?.name ?? t('tyres.title') }} />
        <OfflineBanner onRetry={handleRefresh} />

        {setQuery.isError && !tyreSet ? (
          <ErrorState error={setQuery.error} onRetry={handleRefresh} />
        ) : null}

        {tyreSet ? (
          <>
            <Card style={styles.listCard}>
              <ListRow
                title={t('tyres.fields.season')}
                subtitle={tyreSeasonLabel(tyreSet.season, t)}
                trailing={
                  tyreSet.mounted ? (
                    <Badge label={t(mountedStatusKey(tyreSet.mounted_axle))} tone="success" />
                  ) : tyreSet.retired ? (
                    <Badge label={t('tyres.status.retired')} tone="neutral" />
                  ) : (
                    <Badge label={t('tyres.status.stored')} tone="neutral" />
                  )
                }
              />
              {tyreSet.brand || tyreSet.model ? (
                <ListRow
                  title={t('tyres.fields.brand')}
                  subtitle={[tyreSet.brand, tyreSet.model].filter(Boolean).join(' ')}
                />
              ) : null}
              {tyreSet.size_front ? (
                <ListRow
                  title={t('tyres.fields.size')}
                  subtitle={
                    tyreSet.size_rear && tyreSet.size_rear !== tyreSet.size_front
                      ? `${tyreSet.size_front} / ${tyreSet.size_rear}`
                      : tyreSet.size_front
                  }
                />
              ) : null}
              {tyreSet.dot_front ? (
                <ListRow
                  title={t('tyres.fields.dot')}
                  subtitle={
                    tyreSet.dot_rear && tyreSet.dot_rear !== tyreSet.dot_front
                      ? `${tyreSet.dot_front} / ${tyreSet.dot_rear}`
                      : tyreSet.dot_front
                  }
                />
              ) : null}
              {tyreSet.wheel_details ? (
                <ListRow
                  title={t('tyres.fields.wheelDetails')}
                  subtitle={tyreSet.wheel_details}
                />
              ) : null}
              {!tyreSet.mounted && tyreSet.storage_location ? (
                <ListRow
                  title={t('tyres.fields.storageLocation')}
                  subtitle={tyreSet.storage_location}
                />
              ) : null}
              {tyreSet.distance_km !== null ? (
                <ListRow
                  title={t('tyres.fields.distance')}
                  subtitle={fmt.distance(tyreSet.distance_km, distUnit)}
                />
              ) : null}
              {tyreSet.purchase_date ? (
                <ListRow
                  title={t('tyres.fields.purchaseDate')}
                  subtitle={fmt.date(tyreSet.purchase_date)}
                />
              ) : null}
            </Card>

            {costs?.hasCosts ? (
              <View style={styles.section} testID="tyre-set-costs-section">
                <Text style={styles.sectionTitle}>{t('tyres.costsSection')}</Text>
                <Card style={styles.listCard}>
                  {costs.tyresCost !== null ? (
                    <ListRow
                      title={
                        apiVersion >= 31
                          ? t('tyres.fields.tyresCost')
                          : t('tyres.fields.purchaseCost')
                      }
                      subtitle={fmt.money(costs.tyresCost)}
                    />
                  ) : null}
                  {costs.wheelsCost !== null ? (
                    <ListRow
                      title={t('tyres.fields.wheelsCost')}
                      subtitle={fmt.money(costs.wheelsCost)}
                    />
                  ) : null}
                  {costs.totalCost !== null ? (
                    <ListRow
                      title={t('tyres.fields.totalCost')}
                      subtitle={fmt.money(costs.totalCost)}
                    />
                  ) : null}
                </Card>
              </View>
            ) : null}

            {showNotes && tyreSet.notes ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('tyres.fields.notes')}</Text>
                <Card>
                  <RichText text={tyreSet.notes} style={styles.body} />
                </Card>
              </View>
            ) : null}

            {showAttachments && attachments.length > 0 ? (
              <View style={styles.section} testID="tyre-set-attachments-section">
                <Text style={styles.sectionTitle}>{t('tyres.attachments')}</Text>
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
                      const displayName = att.original_name || att.caption || tyreSet.name;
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

            {apiVersion >= 31 && canWrite && showAttachments ? (
              <PhotoPickerSection
                endpoint={`/tyre-sets/${tyreSet.id}/attachments`}
                onUploaded={() => void setQuery.refetch()}
              />
            ) : null}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('tyres.tread.title')}</Text>
                {canWrite ? (
                  <Button
                    label={showForm ? t('common.cancel') : t('tyres.tread.add')}
                    variant={showForm ? 'ghost' : 'secondary'}
                    disabled={isOffline}
                    onPress={() => {
                      setFormError(null);
                      setShowForm((prev) => !prev);
                    }}
                    testID="tyre-tread-toggle-form-button"
                  />
                ) : null}
              </View>

              {showForm ? (
                <Card style={styles.formCard}>
                  {formError ? (
                    <Text style={styles.errorText} accessibilityRole="alert">
                      {formError}
                    </Text>
                  ) : null}

                  <Field
                    label={t('tyres.tread.measuredOn')}
                    value={measuredOn}
                    onChangeText={setMeasuredOn}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isOffline && !createTread.isPending}
                  />

                  {v?.has_odometer ? (
                    <Field
                      label={t('write.serviceLog.odometerLabel', { unit: t(`units.${distUnit}`) })}
                      value={currentOdoValue}
                      onChangeText={setOdometerText}
                      keyboardType="number-pad"
                      editable={!isOffline && !createTread.isPending}
                    />
                  ) : null}

                  {isMoto ? (
                    <View style={styles.gridRow}>
                      <View style={styles.gridCol}>
                        <Field
                          label={`${t('tyres.tread.positions.front')} (${t(`units.${lengthUnit}`)})`}
                          value={front}
                          onChangeText={setFront}
                          keyboardType="decimal-pad"
                          editable={!isOffline && !createTread.isPending}
                        />
                      </View>
                      <View style={styles.gridCol}>
                        <Field
                          label={`${t('tyres.tread.positions.rear')} (${t(`units.${lengthUnit}`)})`}
                          value={rear}
                          onChangeText={setRear}
                          keyboardType="decimal-pad"
                          editable={!isOffline && !createTread.isPending}
                        />
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={styles.gridRow}>
                        <View style={styles.gridCol}>
                          <Field
                            label={`${t('tyres.tread.positions.frontLeft')} (${t(`units.${lengthUnit}`)})`}
                            value={fl}
                            onChangeText={setFl}
                            keyboardType="decimal-pad"
                            editable={!isOffline && !createTread.isPending}
                          />
                        </View>
                        <View style={styles.gridCol}>
                          <Field
                            label={`${t('tyres.tread.positions.frontRight')} (${t(`units.${lengthUnit}`)})`}
                            value={fr}
                            onChangeText={setFr}
                            keyboardType="decimal-pad"
                            editable={!isOffline && !createTread.isPending}
                          />
                        </View>
                      </View>
                      <View style={styles.gridRow}>
                        <View style={styles.gridCol}>
                          <Field
                            label={`${t('tyres.tread.positions.rearLeft')} (${t(`units.${lengthUnit}`)})`}
                            value={rl}
                            onChangeText={setRl}
                            keyboardType="decimal-pad"
                            editable={!isOffline && !createTread.isPending}
                          />
                        </View>
                        <View style={styles.gridCol}>
                          <Field
                            label={`${t('tyres.tread.positions.rearRight')} (${t(`units.${lengthUnit}`)})`}
                            value={rr}
                            onChangeText={setRr}
                            keyboardType="decimal-pad"
                            editable={!isOffline && !createTread.isPending}
                          />
                        </View>
                      </View>
                    </>
                  )}

                  <Field
                    label={t('tyres.tread.notes')}
                    value={notes}
                    onChangeText={setNotes}
                    hint={markdownHint}
                    multiline
                    editable={!isOffline && !createTread.isPending}
                  />

                  <Button
                    label={createTread.isPending ? t('write.serviceLog.saving') : t('common.save')}
                    loading={createTread.isPending}
                    disabled={isOffline}
                    onPress={() => void handleSaveTread()}
                    testID="tyre-tread-save-button"
                  />
                </Card>
              ) : null}

              {treadItems.length === 0 ? (
                <EmptyState
                  title={t('tyres.tread.emptyTitle')}
                  subtitle={t('tyres.tread.emptySubtitle')}
                />
              ) : (
                <View style={styles.treadList}>
                  {treadItems.map((m) => {
                    const positions = formatTreadPositions(m, fmt, t);
                    return (
                      <Card key={m.id} style={styles.treadCard}>
                        <View style={styles.treadHeader}>
                          <Text style={styles.treadDate}>{fmt.date(m.measured_on)}</Text>
                          {m.min_depth_mm !== null ? (
                            <Badge
                              label={t('tyres.tread.minDepth', {
                                depth: fmt.lengthRange(m.min_depth_mm, null, 'sag'),
                              })}
                              tone={treadTone(m.min_depth_mm, tyreSet.season)}
                            />
                          ) : null}
                        </View>
                        {positions ? <Text style={styles.treadPositions}>{positions}</Text> : null}
                        {m.odometer_km !== null ? (
                          <Text style={styles.treadMeta}>
                            {fmt.distance(m.odometer_km, distUnit)}
                          </Text>
                        ) : null}
                        {m.notes ? <RichText text={m.notes} style={styles.treadMeta} /> : null}
                      </Card>
                    );
                  })}
                </View>
              )}
            </View>
          </>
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
    gap: spacing.xl,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  formCard: {
    gap: spacing.md,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  gridCol: {
    flex: 1,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  treadList: {
    gap: spacing.sm,
  },
  treadCard: {
    gap: spacing.xs,
  },
  treadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  treadDate: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  treadPositions: {
    ...typography.body,
    color: colors.text,
  },
  treadMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photo: {
    width: 108,
    height: 108,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
  },
  fileList: {
    gap: spacing.xs,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fileRowPressed: {
    backgroundColor: colors.surfaceElevated,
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
