import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { hasUserPermission, useAuth } from '@/auth';
import {
  useServiceCategories,
  useServiceItemDefaults,
  useVehicle,
  useVehicles,
} from '@/features/read/hooks';
import { categoryName } from '@/features/read/labels';
import { todayIsoDate, useCreateServiceLog } from '@/features/write/mutations';
import {
  applyServiceItemDefaults,
  createDraftServiceItem,
  readDraftQuantityMl,
  SERVICE_AXLES,
  type DraftServiceItem,
} from '@/features/write/serviceItemDefaults';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import {
  distanceField,
  parseMoneyToCents,
  readDistance,
} from '@/lib/format';
import { QUANTITY_UNITS } from '@/lib/units';
import {
  prefsFromUser,
  useFormatter,
  vehicleDistanceUnit,
  vehicleTitle,
} from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  LoadingState,
  radius,
  SelectModal,
  spacing,
  touchTarget,
  typography,
  useMarkdownHint,
} from '@/theme';

export default function NewServiceLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const fmt = useFormatter();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const initialVehicleId = params.vehicleId ? Number(params.vehicleId) : null;
  const hasFixedVehicle = initialVehicleId !== null && Number.isFinite(initialVehicleId);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const supportsAxle = apiVersion >= 27;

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
  const unit = vehicleDistanceUnit(vehicleQuery.data);
  const volumeUnit = prefs.volumeUnit ?? 'l';
  const availableQuantityUnits = QUANTITY_UNITS[volumeUnit];

  const defaultsData = defaultsQuery.data;
  const defaultsByCategory = useMemo(() => {
    const map = new Map<
      number,
      NonNullable<typeof defaultsData>[number]
    >();
    for (const entry of defaultsData ?? []) {
      map.set(entry.service_category_id, entry);
    }
    return map;
  }, [defaultsData]);

  const initialOdoField = useMemo(
    () =>
      distanceField(
        vehicleQuery.data?.current_odometer_km ?? 0,
        unit,
        prefs.numberFormat,
      ),
    [vehicleQuery.data?.current_odometer_km, unit, prefs.numberFormat],
  );

  const [serviceDate, setServiceDate] = useState(todayIsoDate());
  const [odometerText, setOdometerText] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftServiceItem[]>(() => [
    createDraftServiceItem(availableQuantityUnits[0] ?? 'L'),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const activeCategories = (categoriesQuery.data ?? []).filter((c) => !c.archived);
  const categoryOptions = useMemo(
    () =>
      activeCategories.map((cat) => ({
        value: cat.id,
        label: categoryName(cat.id, activeCategories, t),
      })),
    [activeCategories, t],
  );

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

  const v = vehicleQuery.data;
  const currentOdoValue = odometerText ?? initialOdoField.text;

  const updateItem = (key: string, patch: Partial<DraftServiceItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  };

  const handleSubmit = async () => {
    setError(null);
    setWarnings([]);

    if (!effectiveVehicleId) {
      setError(t('write.serviceLog.vehicleRequired'));
      return;
    }

    const validItems = items.filter((it) => it.categoryId !== null);
    if (validItems.length === 0) {
      setError(t('write.serviceLog.needCategory'));
      return;
    }

    const odometerKm = v?.has_odometer
      ? readDistance(currentOdoValue, initialOdoField, unit, prefs.numberFormat)
      : undefined;

    try {
      const result = await createLog.mutateAsync({
        vehicle_id: effectiveVehicleId,
        service_date: serviceDate.trim() || todayIsoDate(),
        odometer_km: odometerKm,
        notes: notes.trim(),
        items: validItems.map((it) => {
          const cat = activeCategories.find((c) => c.id === it.categoryId);
          const qtyMl = readDraftQuantityMl(it, prefs.numberFormat);
          const costCents = it.costText.trim()
            ? parseMoneyToCents(it.costText, prefs.numberFormat)
            : null;
          return {
            category_id: it.categoryId!,
            brand: it.brand.trim(),
            specification: it.specification.trim(),
            quantity_ml: qtyMl ?? null,
            quantity_unit: it.quantityUnit,
            oem_part_number: it.oemPartNumber.trim(),
            aftermarket_part_number: it.aftermarketPartNumber.trim(),
            cost_cents: costCents,
            cost_type: cat?.is_fluid ? 'fluids' : 'parts',
            ...(supportsAxle && it.axle !== null ? { axle: it.axle } : {}),
          };
        }),
      });

      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings.map((code) => translateErrorCode(code)));
        router.replace({
          pathname: '/service-logs/[id]',
          params: { id: String(result.service_log.id) },
        });
      } else {
        router.replace({
          pathname: '/service-logs/[id]',
          params: { id: String(result.service_log.id) },
        });
      }
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('write.serviceLog.newTitle') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        {warnings.length > 0 ? (
          <Card style={styles.warningCard}>
            <Text style={styles.warningTitle}>{t('write.serviceLog.warningsTitle')}</Text>
            {warnings.map((w, i) => (
              <Text key={i} style={styles.warningText}>
                {w}
              </Text>
            ))}
          </Card>
        ) : null}

        <Card style={styles.card}>
          {!hasFixedVehicle ? (
            <View style={styles.axleGroup}>
              <Text style={styles.fieldLabel}>{t('write.serviceLog.vehicleLabel')}</Text>
              <View style={styles.chipRow}>
                {writableVehicles.map((veh) => {
                  const selected = effectiveVehicleId === veh.id;
                  return (
                    <Pressable
                      key={veh.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setSelectedVehicleId(veh.id);
                        setOdometerText(null);
                      }}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {vehicleTitle(veh)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <Field
            label={t('write.serviceLog.dateLabel')}
            value={serviceDate}
            onChangeText={setServiceDate}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isOffline && !createLog.isPending}
          />

          {v?.has_odometer ? (
            <Field
              label={t('write.serviceLog.odometerLabel', { unit: t(`units.${unit}`) })}
              value={currentOdoValue}
              onChangeText={setOdometerText}
              keyboardType="number-pad"
              editable={!isOffline && !createLog.isPending}
            />
          ) : null}
        </Card>

        <Text style={styles.sectionTitle}>{t('write.serviceLog.itemsTitle')}</Text>

        {items.map((item, idx) => {
          const itemDefaults =
            item.categoryId !== null ? defaultsByCategory.get(item.categoryId) : undefined;
          const hasDefaults = Boolean(itemDefaults?.plan || itemDefaults?.last);

          return (
          <Card key={item.key} style={styles.card}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemHeading}>
                {t('write.serviceLog.categoryLabel')} #{idx + 1}
              </Text>
              {items.length > 1 ? (
                <Button
                  label={t('write.serviceLog.removeItem')}
                  variant="ghost"
                  onPress={() =>
                    setItems((prev) => prev.filter((other) => other.key !== item.key))
                  }
                />
              ) : null}
            </View>

            <SelectModal
              label={t('write.serviceLog.categoryLabel')}
              placeholder={t('write.selectCategory')}
              value={item.categoryId}
              options={categoryOptions}
              disabled={isOffline || createLog.isPending}
              onSelect={(categoryId) => updateItem(item.key, { categoryId })}
              testID={`service-category-select-${idx}`}
            />

            {hasDefaults ? (
              <View style={styles.defaultsRow}>
                {itemDefaults?.plan ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isOffline || createLog.isPending}
                    onPress={() =>
                      setItems((prev) =>
                        prev.map((other) =>
                          other.key === item.key
                            ? applyServiceItemDefaults(
                                other,
                                itemDefaults.plan!,
                                availableQuantityUnits,
                                prefs.numberFormat,
                              )
                            : other,
                        ),
                      )
                    }
                    style={styles.defaultChip}
                    testID={`service-fill-plan-${idx}`}
                  >
                    <Text style={styles.defaultChipText}>
                      {t('write.serviceLog.fillFromPlan')}
                    </Text>
                  </Pressable>
                ) : null}
                {itemDefaults?.last ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isOffline || createLog.isPending}
                    onPress={() =>
                      setItems((prev) =>
                        prev.map((other) =>
                          other.key === item.key
                            ? applyServiceItemDefaults(
                                other,
                                itemDefaults.last!,
                                availableQuantityUnits,
                                prefs.numberFormat,
                              )
                            : other,
                        ),
                      )
                    }
                    style={styles.defaultChip}
                    testID={`service-fill-last-${idx}`}
                  >
                    <Text style={styles.defaultChipText}>
                      {t('write.serviceLog.fillFromLast', {
                        date: fmt.date(itemDefaults.last.service_date),
                      })}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {supportsAxle ? (
              <View style={styles.axleGroup}>
                <Text style={styles.fieldLabel}>{t('logbook.axle.label')}</Text>
                <View style={styles.chipRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: item.axle === null }}
                    disabled={isOffline || createLog.isPending}
                    onPress={() => updateItem(item.key, { axle: null })}
                    style={[styles.chip, item.axle === null && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, item.axle === null && styles.chipTextActive]}
                    >
                      {t('logbook.axle.none')}
                    </Text>
                  </Pressable>
                  {SERVICE_AXLES.map((axle) => {
                    const selected = item.axle === axle;
                    return (
                      <Pressable
                        key={axle}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        disabled={isOffline || createLog.isPending}
                        onPress={() => updateItem(item.key, { axle })}
                        style={[styles.chip, selected && styles.chipActive]}
                        testID={`service-axle-${axle}-${idx}`}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {t(`logbook.axle.${axle}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Field
              label={t('write.serviceLog.brandLabel')}
              value={item.brand}
              onChangeText={(text) => updateItem(item.key, { brand: text })}
              placeholder={t('write.serviceLog.brandPlaceholder')}
              editable={!isOffline && !createLog.isPending}
            />

            <Field
              label={t('write.serviceLog.specLabel')}
              value={item.specification}
              onChangeText={(text) => updateItem(item.key, { specification: text })}
              placeholder={t('write.serviceLog.specPlaceholder')}
              editable={!isOffline && !createLog.isPending}
            />

            <Field
              label={t('write.serviceLog.quantityLabel')}
              value={item.quantityText}
              onChangeText={(text) => updateItem(item.key, { quantityText: text })}
              placeholder={t('write.serviceLog.quantityPlaceholder')}
              keyboardType="decimal-pad"
              editable={!isOffline && !createLog.isPending}
            />

            <View style={styles.chipRow}>
              {availableQuantityUnits.map((qu) => {
                const selected = item.quantityUnit === qu;
                return (
                  <Pressable
                    key={qu}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() =>
                      updateItem(item.key, { quantityUnit: qu, quantityInitial: null })
                    }
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {t(`units.${qu.toLowerCase()}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Field
              label={t('write.serviceLog.oemPartLabel')}
              value={item.oemPartNumber}
              onChangeText={(text) => updateItem(item.key, { oemPartNumber: text })}
              autoCapitalize="characters"
              editable={!isOffline && !createLog.isPending}
            />

            <Field
              label={t('write.serviceLog.aftermarketPartLabel')}
              value={item.aftermarketPartNumber}
              onChangeText={(text) => updateItem(item.key, { aftermarketPartNumber: text })}
              autoCapitalize="characters"
              editable={!isOffline && !createLog.isPending}
            />

            <Field
              label={t('write.serviceLog.costLabel', {
                currency: prefs.currencySymbol ?? prefs.currencyCode,
              })}
              value={item.costText}
              onChangeText={(text) => updateItem(item.key, { costText: text })}
              keyboardType="decimal-pad"
              editable={!isOffline && !createLog.isPending}
            />
          </Card>
          );
        })}

        <Button
          label={t('write.serviceLog.addItem')}
          variant="secondary"
          disabled={isOffline || createLog.isPending}
          onPress={() =>
            setItems((prev) => [
              ...prev,
              createDraftServiceItem(availableQuantityUnits[0] ?? 'L'),
            ])
          }
        />

        <Card style={styles.card}>
          <Field
            label={t('write.serviceLog.notesLabel')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('write.serviceLog.notesPlaceholder')}
            hint={markdownHint}
            multiline
            editable={!isOffline && !createLog.isPending}
          />
        </Card>

        <Button
          label={createLog.isPending ? t('write.serviceLog.saving') : t('common.save')}
          loading={createLog.isPending}
          disabled={isOffline}
          onPress={() => void handleSubmit()}
          testID="service-log-save-button"
        />
      </ScrollView>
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
  sectionTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    gap: spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemHeading: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  axleGroup: {
    gap: spacing.xs,
  },
  defaultsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  defaultChip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  defaultChipText: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.accentText,
    fontWeight: '600',
  },
  warningCard: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
    gap: spacing.xs,
  },
  warningTitle: {
    ...typography.bodyStrong,
    color: colors.warning,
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
