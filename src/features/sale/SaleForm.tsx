import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { todayIsoDate } from '@/features/write/mutations';
import { translateError, translateErrorCode } from '@/i18n/translateError';
import { distanceField, type NumberFormat } from '@/lib/format';
import type { DistanceUnit } from '@/lib/units';
import { Button, Card, colors, Field, spacing, typography } from '@/theme';

import {
  priceField,
  type SaleSubmitPayload,
  validateSaleInput,
  type VehicleSale,
} from './helpers';

export interface SaleFormProps {
  hasOdometer: boolean;
  currentOdometerKm: number;
  unit: DistanceUnit;
  initialSale: VehicleSale | null;
  canViewCosts: boolean;
  canExport: boolean;
  currencyLabel: string;
  numberFormat: NumberFormat;
  isOffline?: boolean;
  onSubmit: (payload: SaleSubmitPayload) => Promise<void>;
  onClose: () => void;
  onOpenHandover?: () => void;
}

export function SaleForm({
  hasOdometer,
  currentOdometerKm,
  unit,
  initialSale,
  canViewCosts,
  canExport,
  currencyLabel,
  numberFormat,
  isOffline = false,
  onSubmit,
  onClose,
  onOpenHandover,
}: SaleFormProps) {
  const { t } = useTranslation();
  const [correcting] = useState(initialSale !== null);
  const [initialOdometer] = useState(() =>
    distanceField(initialSale?.odometer_km ?? currentOdometerKm, unit, numberFormat),
  );
  const [initialPrice] = useState(() =>
    priceField(initialSale?.price_cents ?? null, numberFormat),
  );

  const [soldOn, setSoldOn] = useState(initialSale?.sold_on ?? todayIsoDate());
  const [odometerText, setOdometerText] = useState(initialOdometer.text);
  const [priceText, setPriceText] = useState(initialPrice.text);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [pendingJumpPayload, setPendingJumpPayload] = useState<SaleSubmitPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submitPayload = async (payload: SaleSubmitPayload) => {
    setGeneralError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      await onSubmit(payload);
      setPendingJumpPayload(null);
      if (correcting) {
        onClose();
      } else {
        setDone(true);
      }
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === 'odometer.large_jump_requires_confirmation') {
          setPendingJumpPayload({ ...payload, confirm_large_jump: true });
          setGeneralError(translateError(err));
          return;
        }
        const entries = Object.entries(err.fields);
        if (entries.length > 0) {
          const translated: Record<string, string> = {};
          for (const [field, code] of entries) {
            translated[field] = translateErrorCode(code, err.params);
          }
          setFieldErrors(translated);
          return;
        }
      }
      setGeneralError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = () => {
    const result = validateSaleInput({
      soldOn,
      today: todayIsoDate(),
      hasOdometer,
      odometerText,
      initialOdometer,
      initialSaleOdometerKm: initialSale?.odometer_km ?? null,
      unit,
      canViewCosts,
      priceText,
      initialPrice,
      numberFormat,
    });

    if (!result.payload) {
      const translated: Record<string, string> = {};
      for (const [field, code] of Object.entries(result.errors)) {
        translated[field] = translateErrorCode(code);
      }
      setFieldErrors(translated);
      setGeneralError(null);
      setPendingJumpPayload(null);
      return;
    }

    void submitPayload(result.payload);
  };

  if (done) {
    return (
      <View style={styles.container} testID="sale-done-view">
        <Card style={styles.card}>
          <Text style={styles.doneTitle}>{t('vehicles.sale.doneTitle')}</Text>
          <Text style={styles.hintText}>
            {canExport && onOpenHandover
              ? t('vehicles.sale.doneHandover')
              : t('vehicles.sale.done')}
          </Text>
          <View style={styles.actions}>
            {canExport && onOpenHandover ? (
              <Button
                label={t('vehicles.handover.open')}
                onPress={onOpenHandover}
                testID="sale-open-handover-button"
              />
            ) : null}
            <Button
              label={t('common.done')}
              variant={canExport && onOpenHandover ? 'secondary' : 'primary'}
              onPress={onClose}
              testID="sale-done-close-button"
            />
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isOffline ? (
        <Card style={styles.warningCard}>
          <Text style={styles.warningText}>{t('offline.writeDisabled')}</Text>
        </Card>
      ) : null}

      {generalError && !pendingJumpPayload ? (
        <Card style={styles.errorCard} accessibilityRole="alert" testID="sale-error-card">
          <Text style={styles.errorText}>{generalError}</Text>
        </Card>
      ) : null}

      {pendingJumpPayload ? (
        <Card style={styles.warningCard} accessibilityRole="alert" testID="sale-confirm-card">
          <Text style={styles.warningTitle}>{t('write.odometer.confirmLargeJumpTitle')}</Text>
          {generalError ? <Text style={styles.warningText}>{generalError}</Text> : null}
          <Button
            label={t('write.odometer.confirmLargeJumpButton')}
            variant="danger"
            loading={busy}
            disabled={isOffline}
            onPress={() => void submitPayload(pendingJumpPayload)}
            testID="sale-confirm-button"
          />
        </Card>
      ) : null}

      <Card style={styles.card}>
        {!correcting ? <Text style={styles.hintText}>{t('vehicles.sale.hint')}</Text> : null}

        <Field
          label={t('vehicles.sale.date')}
          value={soldOn}
          onChangeText={(text) => {
            setSoldOn(text);
            setFieldErrors((prev) => ({ ...prev, sold_on: '' }));
          }}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy && !isOffline}
          error={fieldErrors.sold_on || undefined}
          testID="sale-date-input"
        />

        {hasOdometer ? (
          <Field
            label={`${t('vehicles.sale.odometer')} (${t(`units.${unit}`)})`}
            value={odometerText}
            onChangeText={(text) => {
              setOdometerText(text);
              setPendingJumpPayload(null);
              setFieldErrors((prev) => ({ ...prev, odometer_km: '' }));
            }}
            placeholder={t('write.odometer.readingPlaceholder')}
            keyboardType="number-pad"
            editable={!busy && !isOffline}
            error={fieldErrors.odometer_km || undefined}
            testID="sale-odometer-input"
          />
        ) : null}

        {canViewCosts ? (
          <Field
            label={`${t('vehicles.sale.price')} (${currencyLabel})`}
            value={priceText}
            onChangeText={(text) => {
              setPriceText(text);
              setFieldErrors((prev) => ({ ...prev, price_cents: '' }));
            }}
            placeholder={t('vehicles.sale.pricePlaceholder')}
            keyboardType="decimal-pad"
            editable={!busy && !isOffline}
            error={fieldErrors.price_cents || undefined}
            testID="sale-price-input"
          />
        ) : null}

        <Button
          label={
            busy
              ? t('write.odometer.saving')
              : correcting
                ? t('common.save')
                : t('vehicles.sale.submit')
          }
          loading={busy}
          disabled={isOffline}
          onPress={handleSave}
          testID="sale-save-button"
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  card: {
    gap: spacing.md,
  },
  doneTitle: {
    ...typography.title,
    color: colors.text,
  },
  hintText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  warningCard: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.warning,
    gap: spacing.sm,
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
