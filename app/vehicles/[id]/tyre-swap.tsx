import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { canSeeArea, useAuth } from '@/auth';
import {
  useServiceCategories,
  useServiceLogs,
  useTyreSets,
  useTyreSwaps,
  useVehicle,
} from '@/features/read/hooks';
import { categoryName } from '@/features/read/labels';
import {
  displacedSetsForSwap,
  formatServiceLogOptionLabel,
  TYRE_SINGLE_AXLE_MIN_API_VERSION,
  TYRE_SWAP_AXLES,
  type TyreSwapAxle,
} from '@/features/tyres/helpers';
import { todayIsoDate, useCreateTyreSwap } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { distanceField, readDistance } from '@/lib/format';
import { prefsFromUser, useFormatter, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  LoadingState,
  ScreenScrollView,
  SelectModal,
  spacing,
  typography,
  useMarkdownHint,
} from '@/theme';

const NONE_VALUE = 0;

export default function NewTyreSwapScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ id: string }>();
  const vehicleId = Number(params.id);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const canLinkServiceLog = apiVersion >= 31 && canSeeArea(user, 'service_logs.view');
  const canSelectAxle = apiVersion >= TYRE_SINGLE_AXLE_MIN_API_VERSION;
  const showNotes = canSeeArea(user, 'notes.view');

  const vehicleQuery = useVehicle(vehicleId);
  const setsQuery = useTyreSets(vehicleId);
  const swapsQuery = useTyreSwaps(vehicleId);
  const serviceLogsQuery = useServiceLogs(canLinkServiceLog ? vehicleId : undefined);
  const categoriesQuery = useServiceCategories();
  const createSwap = useCreateTyreSwap(vehicleId);

  const prefs = prefsFromUser(user);
  const v = vehicleQuery.data;
  const unit = vehicleDistanceUnit(v);

  const sets = useMemo(() => setsQuery.data ?? [], [setsQuery.data]);
  const latestSwapDate = swapsQuery.data?.[0]?.swapped_on ?? null;

  const initialOdoField = useMemo(
    () => distanceField(v?.current_odometer_km ?? 0, unit, prefs.numberFormat),
    [v?.current_odometer_km, unit, prefs.numberFormat],
  );

  const [mountedSetId, setMountedSetId] = useState<number>(NONE_VALUE);
  const [unmountedSetId, setUnmountedSetId] = useState<number>(NONE_VALUE);
  const [axle, setAxle] = useState<TyreSwapAxle>('all');
  const [serviceLogId, setServiceLogId] = useState<number>(NONE_VALUE);
  const [swappedOn, setSwappedOn] = useState(todayIsoDate());
  const [odometerText, setOdometerText] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mountOptions = useMemo(
    () => [
      { value: NONE_VALUE, label: t('tyres.swaps.noneOption') },
      ...sets
        .filter((s) => !s.retired)
        .map((s) => ({ value: s.id, label: s.name })),
    ],
    [sets, t],
  );

  const unmountOptions = useMemo(
    () => [
      { value: NONE_VALUE, label: t('tyres.swaps.noneOption') },
      ...sets.map((s) => ({ value: s.id, label: s.name })),
    ],
    [sets, t],
  );

  const axleOptions = useMemo(
    () => TYRE_SWAP_AXLES.map((a) => ({ value: a, label: t(`tyres.axles.${a}`) })),
    [t],
  );

  const replacesHint = useMemo(() => {
    const displaced = displacedSetsForSwap(sets, {
      mountedSetId: mountedSetId === NONE_VALUE ? null : mountedSetId,
      unmountedSetId: unmountedSetId === NONE_VALUE ? null : unmountedSetId,
      axle: canSelectAxle ? axle : 'all',
      swappedOn: swappedOn.trim() || todayIsoDate(),
      latestSwapDate,
    });
    const [first, second] = displaced;
    if (!first) return undefined;
    if (!second) return t('tyres.swaps.replacesMounted', { name: first.name });
    return t('tyres.swaps.replacesMountedTwo', { front: first.name, rear: second.name });
  }, [sets, mountedSetId, unmountedSetId, canSelectAxle, axle, swappedOn, latestSwapDate, t]);

  const serviceLogOptions = useMemo(() => {
    const items = serviceLogsQuery.data?.items ?? [];
    const resolveCat = (categoryId: number) => categoryName(categoryId, categoriesQuery.data, t);
    return [
      { value: NONE_VALUE, label: t('tyres.swaps.noneOption') },
      ...items.map((log) => ({
        value: log.id,
        label: formatServiceLogOptionLabel(log, fmt, unit, resolveCat),
      })),
    ];
  }, [serviceLogsQuery.data?.items, categoriesQuery.data, fmt, unit, t]);

  if ((vehicleQuery.isPending && !v) || (setsQuery.isPending && !setsQuery.data)) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tyres.swaps.add') }} />
        <LoadingState />
      </View>
    );
  }

  const currentOdoValue = odometerText ?? initialOdoField.text;

  const handleSubmit = async () => {
    setError(null);
    const mounted = mountedSetId === NONE_VALUE ? null : mountedSetId;
    const unmounted = unmountedSetId === NONE_VALUE ? null : unmountedSetId;

    if (mounted === null && unmounted === null) {
      setError(t('tyres.swaps.needSet'));
      return;
    }
    if (mounted !== null && mounted === unmounted) {
      setError(t('tyres.swaps.sameSet'));
      return;
    }

    const odometerKm = v?.has_odometer
      ? readDistance(currentOdoValue, initialOdoField, unit, prefs.numberFormat)
      : undefined;

    try {
      await createSwap.mutateAsync({
        mounted_set_id: mounted,
        unmounted_set_id: unmounted,
        ...(canSelectAxle ? { axle } : {}),
        swapped_on: swappedOn.trim() || todayIsoDate(),
        odometer_km: odometerKm,
        ...(canLinkServiceLog
          ? { service_log_id: serviceLogId === NONE_VALUE ? null : serviceLogId }
          : {}),
        ...(showNotes ? { notes: notes.trim() } : {}),
      });
      router.back();
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('tyres.swaps.add') }} />
      <ScreenScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {isOffline ? (
          <Card style={styles.warningCard}>
            <Text style={styles.warningText}>{t('offline.writeDisabled')}</Text>
          </Card>
        ) : null}

        {error ? (
          <Card style={styles.errorCard} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </Card>
        ) : null}

        <Card style={styles.card}>
          <SelectModal
            label={t('tyres.swaps.mountedSet')}
            placeholder={t('tyres.swaps.noneOption')}
            value={mountedSetId}
            options={mountOptions}
            disabled={isOffline || createSwap.isPending}
            onSelect={setMountedSetId}
            testID="tyre-swap-mounted-select"
          />

          <SelectModal
            label={t('tyres.swaps.unmountedSet')}
            hint={replacesHint}
            placeholder={t('tyres.swaps.noneOption')}
            value={unmountedSetId}
            options={unmountOptions}
            disabled={isOffline || createSwap.isPending}
            onSelect={setUnmountedSetId}
            testID="tyre-swap-unmounted-select"
          />

          {canSelectAxle ? (
            <SelectModal
              label={t('tyres.swaps.axle')}
              placeholder={t('tyres.axles.all')}
              value={axle}
              options={axleOptions}
              searchable={false}
              disabled={isOffline || createSwap.isPending}
              onSelect={setAxle}
              testID="tyre-swap-axle-select"
            />
          ) : null}

          <Field
            label={t('tyres.swaps.swappedOn')}
            value={swappedOn}
            onChangeText={setSwappedOn}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isOffline && !createSwap.isPending}
          />

          {v?.has_odometer ? (
            <Field
              label={t('write.serviceLog.odometerLabel', { unit: t(`units.${unit}`) })}
              value={currentOdoValue}
              onChangeText={setOdometerText}
              keyboardType="number-pad"
              editable={!isOffline && !createSwap.isPending}
            />
          ) : null}

          {canLinkServiceLog && serviceLogOptions.length > 1 ? (
            <SelectModal
              label={t('tyres.swaps.serviceLog')}
              placeholder={t('tyres.swaps.noneOption')}
              value={serviceLogId}
              options={serviceLogOptions}
              disabled={isOffline || createSwap.isPending}
              onSelect={setServiceLogId}
              testID="tyre-swap-service-log-select"
            />
          ) : null}

          {showNotes ? (
            <Field
              label={t('tyres.swaps.notes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('tyres.swaps.notesPlaceholder')}
              hint={markdownHint}
              multiline
              editable={!isOffline && !createSwap.isPending}
            />
          ) : null}
        </Card>

        <Button
          label={createSwap.isPending ? t('write.serviceLog.saving') : t('common.save')}
          loading={createSwap.isPending}
          disabled={isOffline}
          onPress={() => void handleSubmit()}
          testID="tyre-swap-save-button"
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
    gap: spacing.lg,
  },
  card: {
    gap: spacing.md,
  },
  warningCard: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
  },
  warningText: {
    ...typography.body,
    color: colors.warning,
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
});
