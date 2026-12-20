import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, Text, View } from 'react-native';

import {
  type FillUp,
  type FillUpInput,
  priceFromTotal,
  totalFromPrice,
} from '@/features/fuel/helpers';
import {
  distanceField,
  type FormatPrefs,
  type Formatter,
  metricField,
  metricToInput,
  type NumberFormat,
  parseNumber,
  readDistance,
  readMetricField,
  toInputValue,
} from '@/lib/format';
import { type DistanceUnit, FUEL_VOLUME, fuelPriceSpec, fuelVolumeUnit } from '@/lib/units';
import { Button, Card, colors, Field, spacing, typography, useMarkdownHint } from '@/theme';

export interface FillUpFormProps {
  fillUp?: FillUp | null;
  hasOdometer: boolean;
  currentOdometerKm: number;
  distanceUnit: DistanceUnit;
  prefs: FormatPrefs;
  fmt: Formatter;
  showCosts: boolean;
  showNotes: boolean;
  isOffline: boolean;
  isSaving: boolean;
  serverError?: string | null;
  onSubmit: (body: FillUpInput) => void | Promise<void>;
}

type CostSource = 'price' | 'total';

function moneyText(cents: number | null, nf: NumberFormat): string {
  return cents === null ? '' : toInputValue(cents / 100, nf, 2);
}

function parseMoney(raw: string, nf: NumberFormat): number | null | undefined {
  if (raw.trim() === '') return null;
  const n = parseNumber(raw, nf);
  return n === null ? undefined : Math.round(n * 100);
}

function todayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function FillUpForm({
  fillUp,
  hasOdometer,
  currentOdometerKm,
  distanceUnit,
  prefs,
  fmt,
  showCosts,
  showNotes,
  isOffline,
  isSaving,
  serverError,
  onSubmit,
}: FillUpFormProps) {
  const { t } = useTranslation();
  const markdownHint = useMarkdownHint();

  const nf = prefs.numberFormat;
  const fuelUnit = fuelVolumeUnit(prefs.volumeUnit);
  const volumeSpec = FUEL_VOLUME[fuelUnit];
  const priceSpec = fuelPriceSpec(fuelUnit);
  const volumeUnitLabel = t(`units.${volumeSpec.label}`);
  const distanceUnitLabel = t(`units.${distanceUnit}`);
  const currencyLabel = prefs.currencySymbol ?? prefs.currencyCode;

  const [fillDate, setFillDate] = useState(() => fillUp?.fill_date ?? todayIso());
  const [initial] = useState(() => ({
    odometer: distanceField(fillUp?.odometer_km ?? null, distanceUnit, nf),
    volume: metricField(fillUp?.volume_ml ?? null, volumeSpec, nf),
    price: metricField(fillUp?.price_per_l_cents ?? null, priceSpec, nf),
    total: {
      text: moneyText(fillUp?.total_cost_cents ?? null, nf),
      value: fillUp?.total_cost_cents ?? null,
    },
  }));

  const [odometer, setOdometer] = useState(initial.odometer.text);
  const [volume, setVolume] = useState(initial.volume.text);
  const [price, setPrice] = useState(initial.price.text);
  const [total, setTotal] = useState(initial.total.text);
  const [source, setSource] = useState<CostSource>(() =>
    fillUp && fillUp.price_per_l_cents === null && fillUp.total_cost_cents !== null
      ? 'total'
      : 'price',
  );
  // Keep both stored values untouched when editing unless volume, price, or total changes.
  const [costTouched, setCostTouched] = useState(false);
  const [fullTank, setFullTank] = useState(fillUp?.full_tank ?? true);
  const [missedPrevious, setMissedPrevious] = useState(fillUp?.missed_previous ?? false);
  const [notes, setNotes] = useState(fillUp?.notes ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const readVolume = (raw: string) => readMetricField(raw, initial.volume, volumeSpec, nf, true);
  const readPrice = (raw: string) => readMetricField(raw, initial.price, priceSpec, nf, false);
  const readTotal = (raw: string) =>
    raw.trim() === initial.total.text.trim() ? initial.total.value : parseMoney(raw, nf);

  const followCost = (
    from: CostSource,
    volumeText: string,
    priceText: string,
    totalText: string,
  ) => {
    const ml = readVolume(volumeText);
    if (from === 'price') {
      const p = readPrice(priceText);
      if (p === null) setTotal('');
      else if (p !== undefined && ml != null && ml > 0) {
        setTotal(moneyText(totalFromPrice(p, ml), nf));
      }
    } else {
      const c = readTotal(totalText);
      if (c === null) setPrice('');
      else if (c !== undefined && ml != null && ml > 0) {
        setPrice(metricToInput(priceFromTotal(c, ml), priceSpec, nf));
      }
    }
  };

  const handleChangeVolume = (v: string) => {
    setVolume(v);
    setCostTouched(true);
    followCost(source, v, price, total);
  };

  const handleChangePrice = (v: string) => {
    setPrice(v);
    setSource('price');
    setCostTouched(true);
    followCost('price', volume, v, total);
  };

  const handleChangeTotal = (v: string) => {
    setTotal(v);
    setSource('total');
    setCostTouched(true);
    followCost('total', volume, price, v);
  };

  const handleSubmit = () => {
    setLocalError(null);

    const trimmedDate = fillDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setLocalError(t('fuel.validation.dateRequired'));
      return;
    }

    let odometerKm: number | null = null;
    if (hasOdometer && odometer.trim() !== '') {
      const parsedKm = readDistance(odometer, initial.odometer, distanceUnit, nf);
      if (parsedKm === null) {
        setLocalError(t('fuel.validation.odometerInvalid'));
        return;
      }
      odometerKm = parsedKm;
    }

    const volumeMl = readVolume(volume);
    if (volumeMl === null) {
      setLocalError(t('fuel.validation.volumeRequired'));
      return;
    }
    if (volumeMl === undefined || volumeMl <= 0) {
      setLocalError(t('fuel.validation.volumeInvalid'));
      return;
    }

    let priceCents: number | null = null;
    let totalCents: number | null = null;
    if (showCosts) {
      if (!costTouched) {
        priceCents = initial.price.value;
        totalCents = initial.total.value;
      } else if (source === 'price') {
        const p = readPrice(price);
        if (p === undefined || (p !== null && p < 0)) {
          setLocalError(t('fuel.validation.priceInvalid'));
          return;
        }
        priceCents = p;
      } else {
        const c = readTotal(total);
        if (c === undefined || (c !== null && c < 0)) {
          setLocalError(t('fuel.validation.totalInvalid'));
          return;
        }
        totalCents = c;
      }
    }

    const body: FillUpInput = {
      fill_date: trimmedDate,
      odometer_km: odometerKm,
      volume_ml: volumeMl,
      full_tank: fullTank,
      missed_previous: missedPrevious,
      ...(showCosts
        ? { price_per_l_cents: priceCents, total_cost_cents: totalCents }
        : {}),
      ...(showNotes ? { notes: notes.trim() } : {}),
    };

    void onSubmit(body);
  };

  const errorMessage = localError ?? serverError ?? null;

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {errorMessage}
        </Text>
      ) : null}

      <Card style={styles.card}>
        <Field
          label={t('fuel.fields.date')}
          value={fillDate}
          onChangeText={setFillDate}
          placeholder={t('fuel.fields.datePlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          testID="fill-up-date-input"
        />

        {hasOdometer ? (
          <Field
            label={t('fuel.fields.odometer', { unit: distanceUnitLabel })}
            value={odometer}
            onChangeText={setOdometer}
            keyboardType="number-pad"
            hint={t('fuel.fields.odometerHint', {
              value: fmt.distance(currentOdometerKm, distanceUnit),
            })}
            testID="fill-up-odometer-input"
          />
        ) : null}

        <Field
          label={t('fuel.fields.volume', { unit: volumeUnitLabel })}
          value={volume}
          onChangeText={handleChangeVolume}
          keyboardType="decimal-pad"
          testID="fill-up-volume-input"
        />

        {showCosts ? (
          <>
            <Field
              label={t('fuel.fields.price', {
                unit: volumeUnitLabel,
                currency: currencyLabel,
              })}
              value={price}
              onChangeText={handleChangePrice}
              keyboardType="decimal-pad"
              testID="fill-up-price-input"
            />
            <Field
              label={t('fuel.fields.total', { currency: currencyLabel })}
              value={total}
              onChangeText={handleChangeTotal}
              keyboardType="decimal-pad"
              hint={t('fuel.fields.totalHint')}
              testID="fill-up-total-input"
            />
          </>
        ) : null}

        <View style={styles.switchRow}>
          <View style={styles.switchMeta}>
            <Text style={styles.switchLabel}>{t('fuel.fields.fullTank')}</Text>
            <Text style={styles.switchHint}>{t('fuel.fields.fullTankHint')}</Text>
          </View>
          <Switch
            value={fullTank}
            onValueChange={setFullTank}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={colors.text}
            accessibilityLabel={t('fuel.fields.fullTank')}
            testID="fill-up-full-tank-switch"
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchMeta}>
            <Text style={styles.switchLabel}>{t('fuel.fields.missedPrevious')}</Text>
            <Text style={styles.switchHint}>{t('fuel.fields.missedPreviousHint')}</Text>
          </View>
          <Switch
            value={missedPrevious}
            onValueChange={setMissedPrevious}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={colors.text}
            accessibilityLabel={t('fuel.fields.missedPrevious')}
            testID="fill-up-missed-previous-switch"
          />
        </View>

        {showNotes ? (
          <Field
            label={t('fuel.fields.notes')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('fuel.fields.notesPlaceholder')}
            hint={markdownHint}
            multiline
            numberOfLines={3}
            style={styles.notesInput}
            testID="fill-up-notes-input"
          />
        ) : null}
      </Card>

      <Button
        label={isSaving ? t('fuel.saving') : t('common.save')}
        loading={isSaving}
        disabled={isOffline || isSaving}
        onPress={handleSubmit}
        testID="fill-up-save-button"
      />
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
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    gap: spacing.md,
  },
  switchMeta: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  switchHint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  notesInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
});
