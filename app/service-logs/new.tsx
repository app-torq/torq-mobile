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
import { useAuth } from '@/auth';
import { useServiceCategories, useVehicle } from '@/features/read/hooks';
import { categoryName } from '@/features/read/labels';
import { todayIsoDate, useCreateServiceLog } from '@/features/write/mutations';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import {
  distanceField,
  inputToMetric,
  parseMoneyToCents,
  readDistance,
} from '@/lib/format';
import { QUANTITY, QUANTITY_UNITS, type QuantityUnit } from '@/lib/units';
import { prefsFromUser, vehicleDistanceUnit } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  LoadingState,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

interface DraftItem {
  key: string;
  categoryId: number | null;
  brand: string;
  specification: string;
  quantityText: string;
  quantityUnit: QuantityUnit;
  oemPartNumber: string;
  aftermarketPartNumber: string;
  costText: string;
}

function createDraftItem(defaultUnit: QuantityUnit): DraftItem {
  return {
    key: `${Date.now()}-${Math.random()}`,
    categoryId: null,
    brand: '',
    specification: '',
    quantityText: '',
    quantityUnit: defaultUnit,
    oemPartNumber: '',
    aftermarketPartNumber: '',
    costText: '',
  };
}

export default function NewServiceLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { isOffline } = useOffline();
  const params = useLocalSearchParams<{ vehicleId: string }>();
  const vehicleId = Number(params.vehicleId);

  const vehicleQuery = useVehicle(vehicleId);
  const categoriesQuery = useServiceCategories();
  const createLog = useCreateServiceLog();

  const prefs = prefsFromUser(user);
  const unit = vehicleDistanceUnit(vehicleQuery.data);
  const volumeUnit = prefs.volumeUnit ?? 'l';
  const availableQuantityUnits = QUANTITY_UNITS[volumeUnit];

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
  const [items, setItems] = useState<DraftItem[]>(() => [
    createDraftItem(availableQuantityUnits[0] ?? 'L'),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const activeCategories = (categoriesQuery.data ?? []).filter((c) => !c.archived);

  if (vehicleQuery.isPending && !vehicleQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('write.serviceLog.newTitle') }} />
        <LoadingState />
      </View>
    );
  }

  const v = vehicleQuery.data;
  const currentOdoValue = odometerText ?? initialOdoField.text;

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  };

  const handleSubmit = async () => {
    setError(null);
    setWarnings([]);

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
        vehicle_id: vehicleId,
        service_date: serviceDate.trim() || todayIsoDate(),
        odometer_km: odometerKm,
        notes: notes.trim(),
        items: validItems.map((it) => {
          const cat = activeCategories.find((c) => c.id === it.categoryId);
          const qtyMl = it.quantityText.trim()
            ? inputToMetric(
                it.quantityText,
                QUANTITY[it.quantityUnit],
                prefs.numberFormat,
                true,
              )
            : null;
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

        {items.map((item, idx) => (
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

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {activeCategories.map((cat) => {
                const selected = item.categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => updateItem(item.key, { categoryId: cat.id })}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {categoryName(cat.id, activeCategories, t)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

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
                    onPress={() => updateItem(item.key, { quantityUnit: qu })}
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
        ))}

        <Button
          label={t('write.serviceLog.addItem')}
          variant="secondary"
          disabled={isOffline || createLog.isPending}
          onPress={() =>
            setItems((prev) => [...prev, createDraftItem(availableQuantityUnits[0] ?? 'L')])
          }
        />

        <Card style={styles.card}>
          <Field
            label={t('write.serviceLog.notesLabel')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('write.serviceLog.notesPlaceholder')}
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
