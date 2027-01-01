import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { isApiError } from '@/api/errors';
import type { components } from '@/api/schema';
import { todayIsoDate } from '@/features/write/mutations';
import {
  applyServiceItemDefaults,
  categoryOptionsForItem,
  createDraftServiceItem,
  draftServiceItemFromExisting,
  findDuplicateServiceItemKeys,
  namedServiceItemDefaults,
  normalizeItemName,
  readDraftQuantityMl,
  resolveLastServiceItemDefault,
  SERVICE_AXLES,
  type DraftServiceItem,
  type ServiceCategory,
  type ServiceItemDefaultEntry,
} from '@/features/write/serviceItemDefaults';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import {
  createFormatter,
  distanceField,
  parseMoneyToCents,
  readDistance,
  type FormatPrefs,
  type UnitKey,
} from '@/lib/format';
import { QUANTITY_UNITS } from '@/lib/units';
import { vehicleDistanceUnit, vehicleTitle } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  radius,
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

type Vehicle = components['schemas']['Vehicle'];
type ServiceLog = components['schemas']['ServiceLog'];
type ServiceLogInput = components['schemas']['ServiceLogInput'];

export interface ServiceLogFormProps {
  existingLog?: ServiceLog;
  vehicle: Vehicle | undefined;
  writableVehicles?: readonly Vehicle[];
  selectedVehicleId?: number | null;
  onSelectVehicle?: (vehicleId: number) => void;
  categories: readonly ServiceCategory[];
  defaults: readonly ServiceItemDefaultEntry[] | undefined;
  apiVersion: number;
  prefs: FormatPrefs;
  markdownHint?: string;
  isOffline: boolean;
  isPending: boolean;
  onSubmit: (body: ServiceLogInput) => Promise<{
    service_log: ServiceLog;
    warnings?: string[];
  }>;
  onSaved: (logId: number, warnings: string[]) => void;
}

export function ServiceLogForm({
  existingLog,
  vehicle,
  writableVehicles,
  selectedVehicleId,
  onSelectVehicle,
  categories,
  defaults,
  apiVersion,
  prefs,
  markdownHint,
  isOffline,
  isPending,
  onSubmit,
  onSaved,
}: ServiceLogFormProps) {
  const { t } = useTranslation();
  const supportsAxle = apiVersion >= 27;
  const supportsItemName = apiVersion >= 39;

  const effectiveVehicleId = existingLog?.vehicle_id ?? vehicle?.id ?? selectedVehicleId ?? null;
  const unit = vehicleDistanceUnit(vehicle);
  const volumeUnit = prefs.volumeUnit ?? 'l';
  const availableQuantityUnits = QUANTITY_UNITS[volumeUnit];

  const fmt = useMemo(
    () => createFormatter(prefs, (key: UnitKey) => t(`units.${key}`)),
    [prefs, t],
  );

  const defaultsByCategory = useMemo(() => {
    const map = new Map<number, ServiceItemDefaultEntry>();
    for (const entry of defaults ?? []) {
      map.set(entry.service_category_id, entry);
    }
    return map;
  }, [defaults]);

  const initialOdoField = useMemo(
    () =>
      distanceField(
        existingLog
          ? existingLog.odometer_recorded
            ? existingLog.odometer_km
            : null
          : (vehicle?.current_odometer_km ?? 0),
        unit,
        prefs.numberFormat,
      ),
    [existingLog, vehicle?.current_odometer_km, unit, prefs.numberFormat],
  );

  const [serviceDate, setServiceDate] = useState(existingLog?.service_date ?? todayIsoDate());
  const [odometerText, setOdometerText] = useState<string | null>(null);
  const [notes, setNotes] = useState(existingLog?.notes ?? '');
  const [items, setItems] = useState<DraftServiceItem[]>(() =>
    existingLog && existingLog.items.length > 0
      ? existingLog.items.map((it) =>
          draftServiceItemFromExisting(it, availableQuantityUnits, prefs.numberFormat),
        )
      : [createDraftServiceItem(availableQuantityUnits[0] ?? 'L')],
  );
  const [error, setError] = useState<string | null>(null);
  const [itemNameErrors, setItemNameErrors] = useState<Record<string, string>>({});
  const [warnings, setWarnings] = useState<string[]>([]);

  const currentOdoValue = odometerText ?? initialOdoField.text;

  const updateItem = (key: string, patch: Partial<DraftServiceItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
    if ('name' in patch || 'categoryId' in patch || 'axle' in patch) {
      setItemNameErrors((prev) => {
        if (Object.keys(prev).length === 0) return prev;
        return {};
      });
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setItemNameErrors({});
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

    const duplicateKeys = findDuplicateServiceItemKeys(
      validItems.map((it) => ({
        key: it.key,
        categoryId: it.categoryId,
        name: supportsItemName ? it.name : '',
        axle: supportsAxle ? it.axle : null,
      })),
    );
    if (duplicateKeys.size > 0) {
      const msg = supportsItemName
        ? t('write.serviceLog.nameTaken')
        : translateErrorCode('service_log.duplicate_category');
      if (supportsItemName) {
        const nextErrors: Record<string, string> = {};
        for (const key of duplicateKeys) {
          nextErrors[key] = msg;
        }
        setItemNameErrors(nextErrors);
      }
      setError(msg);
      return;
    }

    const odometerKm = vehicle?.has_odometer
      ? readDistance(currentOdoValue, initialOdoField, unit, prefs.numberFormat)
      : undefined;

    try {
      const result = await onSubmit({
        vehicle_id: effectiveVehicleId,
        service_date: serviceDate.trim() || todayIsoDate(),
        odometer_km: odometerKm,
        notes: notes.trim(),
        ...(existingLog
          ? {
              extra_cost_cents: existingLog.extra_cost_cents,
              extra_cost_label: existingLog.extra_cost_label,
              meter_readings: existingLog.meter_readings,
            }
          : {}),
        items: validItems.map((it) => {
          const cat = categories.find((c) => c.id === it.categoryId);
          const qtyMl = readDraftQuantityMl(it, prefs.numberFormat);
          const costCents = it.costText.trim()
            ? parseMoneyToCents(it.costText, prefs.numberFormat)
            : null;
          return {
            ...(it.id !== undefined ? { id: it.id } : {}),
            category_id: it.categoryId!,
            ...(supportsItemName ? { name: it.name.trim() } : {}),
            brand: it.brand.trim(),
            specification: it.specification.trim(),
            quantity_ml: qtyMl ?? null,
            quantity_unit: it.quantityUnit,
            oem_part_number: it.oemPartNumber.trim(),
            aftermarket_part_number: it.aftermarketPartNumber.trim(),
            cost_cents: costCents,
            cost_type: it.costType || (cat?.is_fluid ? 'fluids' : 'parts'),
            ...(supportsAxle && it.axle !== null ? { axle: it.axle } : {}),
          };
        }),
      });

      const translatedWarnings = (result.warnings ?? []).map((code) => translateErrorCode(code));
      if (translatedWarnings.length > 0) {
        setWarnings(translatedWarnings);
      }
      onSaved(result.service_log.id, translatedWarnings);
    } catch (err) {
      const translated = translateError(err);
      setError(translated);
      if (isApiError(err) && err.code === 'service_log.duplicate_category' && supportsItemName) {
        const nextErrors: Record<string, string> = {};
        for (const [fieldKey, fieldCode] of Object.entries(err.fields)) {
          const match = /^items\.(\d+)\.name$/.exec(fieldKey);
          if (match) {
            const idx = Number(match[1]);
            const target = validItems[idx];
            if (target) {
              nextErrors[target.key] = translateErrorCode(fieldCode);
            }
          }
        }
        if (Object.keys(nextErrors).length > 0) {
          setItemNameErrors(nextErrors);
        }
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
          {!existingLog && writableVehicles && onSelectVehicle ? (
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
                        onSelectVehicle(veh.id);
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
            editable={!isOffline && !isPending}
          />

          {vehicle?.has_odometer ? (
            <Field
              label={t('write.serviceLog.odometerLabel', { unit: t(`units.${unit}`) })}
              value={currentOdoValue}
              onChangeText={setOdometerText}
              keyboardType="number-pad"
              editable={!isOffline && !isPending}
            />
          ) : null}
        </Card>

        <Text style={styles.sectionTitle}>{t('write.serviceLog.itemsTitle')}</Text>

        {items.map((item, idx) => {
          const itemCategoryOptions = categoryOptionsForItem(
            categories,
            item.categoryId,
            vehicle?.vehicle_type,
            t,
          );
          const itemDefaults =
            item.categoryId !== null ? defaultsByCategory.get(item.categoryId) : undefined;
          const lastDefault = resolveLastServiceItemDefault(
            itemDefaults,
            item.axle,
            apiVersion,
            item.name,
          );
          const namedDefaults = namedServiceItemDefaults(itemDefaults, apiVersion);
          const hasDefaults = Boolean(itemDefaults?.plan || lastDefault);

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
                    onPress={() => {
                      setItems((prev) => prev.filter((other) => other.key !== item.key));
                      setItemNameErrors({});
                    }}
                  />
                ) : null}
              </View>

              <SelectModal
                label={t('write.serviceLog.categoryLabel')}
                placeholder={t('write.selectCategory')}
                value={item.categoryId}
                options={itemCategoryOptions}
                disabled={isOffline || isPending}
                onSelect={(categoryId) => updateItem(item.key, { categoryId })}
                testID={`service-category-select-${idx}`}
              />

              {supportsItemName ? (
                <Field
                  label={t('write.serviceLog.itemNameLabel')}
                  value={item.name}
                  onChangeText={(text) => updateItem(item.key, { name: text })}
                  placeholder={t('write.serviceLog.itemNamePlaceholder')}
                  maxLength={120}
                  error={itemNameErrors[item.key]}
                  editable={!isOffline && !isPending}
                  testID={`service-name-input-${idx}`}
                />
              ) : null}

              {namedDefaults.length > 0 ? (
                <View style={styles.axleGroup}>
                  <Text style={styles.fieldLabel}>{t('write.serviceLog.previousNames')}</Text>
                  <View style={styles.chipRow}>
                    {namedDefaults.map((entry, namedIdx) => {
                      const selected =
                        normalizeItemName(item.name) === normalizeItemName(entry.name);
                      return (
                        <Pressable
                          key={`${entry.name}-${namedIdx}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          disabled={isOffline || isPending}
                          onPress={() => {
                            setItems((prev) =>
                              prev.map((other) =>
                                other.key === item.key
                                  ? applyServiceItemDefaults(
                                      { ...other, name: entry.name },
                                      entry,
                                      availableQuantityUnits,
                                      prefs.numberFormat,
                                    )
                                  : other,
                              ),
                            );
                            setItemNameErrors({});
                          }}
                          style={[styles.defaultChip, selected && styles.chipActive]}
                          testID={`service-named-default-${idx}-${namedIdx}`}
                        >
                          <Text
                            style={[
                              styles.defaultChipText,
                              selected && styles.chipTextActive,
                            ]}
                          >
                            {entry.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {hasDefaults ? (
                <View style={styles.defaultsRow}>
                  {itemDefaults?.plan ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={isOffline || isPending}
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
                  {lastDefault ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={isOffline || isPending}
                      onPress={() =>
                        setItems((prev) =>
                          prev.map((other) =>
                            other.key === item.key
                              ? applyServiceItemDefaults(
                                  other,
                                  lastDefault,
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
                          date: fmt.date(lastDefault.service_date),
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
                      disabled={isOffline || isPending}
                      onPress={() => updateItem(item.key, { axle: null })}
                      style={[styles.chip, item.axle === null && styles.chipActive]}
                      testID={`service-axle-none-${idx}`}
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
                          disabled={isOffline || isPending}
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
                editable={!isOffline && !isPending}
                testID={`service-brand-input-${idx}`}
              />

              <Field
                label={t('write.serviceLog.specLabel')}
                value={item.specification}
                onChangeText={(text) => updateItem(item.key, { specification: text })}
                placeholder={t('write.serviceLog.specPlaceholder')}
                editable={!isOffline && !isPending}
              />

              <Field
                label={t('write.serviceLog.quantityLabel')}
                value={item.quantityText}
                onChangeText={(text) => updateItem(item.key, { quantityText: text })}
                placeholder={t('write.serviceLog.quantityPlaceholder')}
                keyboardType="decimal-pad"
                editable={!isOffline && !isPending}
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
                editable={!isOffline && !isPending}
              />

              <Field
                label={t('write.serviceLog.aftermarketPartLabel')}
                value={item.aftermarketPartNumber}
                onChangeText={(text) => updateItem(item.key, { aftermarketPartNumber: text })}
                autoCapitalize="characters"
                editable={!isOffline && !isPending}
              />

              <Field
                label={t('write.serviceLog.costLabel', {
                  currency: prefs.currencySymbol ?? prefs.currencyCode,
                })}
                value={item.costText}
                onChangeText={(text) => updateItem(item.key, { costText: text })}
                keyboardType="decimal-pad"
                editable={!isOffline && !isPending}
              />
            </Card>
          );
        })}

        <Button
          label={t('write.serviceLog.addItem')}
          variant="secondary"
          disabled={isOffline || isPending}
          onPress={() =>
            setItems((prev) => [
              ...prev,
              createDraftServiceItem(availableQuantityUnits[0] ?? 'L'),
            ])
          }
          testID="service-log-add-item-button"
        />

        <Card style={styles.card}>
          <Field
            label={t('write.serviceLog.notesLabel')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('write.serviceLog.notesPlaceholder')}
            hint={markdownHint}
            multiline
            editable={!isOffline && !isPending}
          />
        </Card>

        <Button
          label={isPending ? t('write.serviceLog.saving') : t('common.save')}
          loading={isPending}
          disabled={isOffline}
          onPress={() => void handleSubmit()}
          testID="service-log-save-button"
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
