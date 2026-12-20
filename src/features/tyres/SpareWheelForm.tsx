import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  SPACE_SAVER_HINT_KMH,
  SPARE_WHEEL_KINDS,
  SPARE_WHEEL_LOCATIONS,
  SPARE_WHEEL_TYPES,
  type SpareWheelKind,
  type TyreSpareWheel,
  type TyreSpareWheelInput,
} from '@/features/tyres/helpers';
import {
  type FormatPrefs,
  type Formatter,
  metricField,
  parseMoneyToCents,
  readMetricField,
  toInputValue,
} from '@/lib/format';
import { type DistanceUnit, LENGTH, PRESSURE, SPEED } from '@/lib/units';
import { Button, Card, colors, Field, SelectModal, spacing, typography, useMarkdownHint } from '@/theme';

export interface SpareWheelFormProps {
  spareWheel?: TyreSpareWheel | null;
  distanceUnit: DistanceUnit;
  prefs: FormatPrefs;
  fmt: Formatter;
  showCosts: boolean;
  showNotes: boolean;
  isOffline: boolean;
  isSaving: boolean;
  serverError?: string | null;
  onSubmit: (body: TyreSpareWheelInput) => void | Promise<void>;
}

const EMPTY_OPTION = '';

export function SpareWheelForm({
  spareWheel,
  distanceUnit,
  prefs,
  fmt,
  showCosts,
  showNotes,
  isOffline,
  isSaving,
  serverError,
  onSubmit,
}: SpareWheelFormProps) {
  const { t } = useTranslation();
  const markdownHint = useMarkdownHint();

  const nf = prefs.numberFormat;
  const treadSpec = LENGTH.sag[prefs.lengthUnit ?? 'mm'];
  const pressureSpec = PRESSURE[prefs.pressureUnit ?? 'bar'];
  const speedSpec = SPEED[distanceUnit];

  const [kind, setKind] = useState<string>(spareWheel?.kind ?? 'full_size');
  const [brand, setBrand] = useState(spareWheel?.brand ?? '');
  const [model, setModel] = useState(spareWheel?.model ?? '');
  const [size, setSize] = useState(spareWheel?.size ?? '');
  const [dot, setDot] = useState(spareWheel?.dot ?? '');

  const [initTread] = useState(() => metricField(spareWheel?.tread_mm, treadSpec, nf));
  const [tread, setTread] = useState(initTread.text);

  const [wheelType, setWheelType] = useState<string>(spareWheel?.wheel_type ?? EMPTY_OPTION);
  const [wheelSize, setWheelSize] = useState(spareWheel?.wheel_size ?? '');
  const [location, setLocation] = useState<string>(spareWheel?.location ?? EMPTY_OPTION);

  const [initPressure] = useState(() => metricField(spareWheel?.pressure_bar, pressureSpec, nf));
  const [pressure, setPressure] = useState(initPressure.text);

  const [initSpeed] = useState(() => metricField(spareWheel?.max_speed_kmh, speedSpec, nf));
  const [maxSpeed, setMaxSpeed] = useState(initSpeed.text);

  const [purchaseDate, setPurchaseDate] = useState(spareWheel?.purchase_date ?? '');
  const [purchaseCost, setPurchaseCost] = useState(() =>
    spareWheel?.purchase_cost_cents == null
      ? ''
      : toInputValue(spareWheel.purchase_cost_cents / 100, nf, 2),
  );
  const [lastCheckedOn, setLastCheckedOn] = useState(spareWheel?.last_checked_on ?? '');
  const [notes, setNotes] = useState(spareWheel?.notes ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const hasTyre = kind !== 'none';
  const isSpaceSaver = kind === 'space_saver';

  const kindOptions = useMemo(
    () =>
      SPARE_WHEEL_KINDS.map((k: SpareWheelKind) => ({
        value: k,
        label: t(`tyres.spare.kinds.${k}`),
      })),
    [t],
  );

  const wheelTypeOptions = useMemo(
    () => [
      { value: EMPTY_OPTION, label: t('tyres.swaps.noneOption') },
      ...SPARE_WHEEL_TYPES.map((w) => ({
        value: w,
        label: t(`tyres.spare.wheelTypes.${w}`),
      })),
    ],
    [t],
  );

  const locationOptions = useMemo(
    () => [
      { value: EMPTY_OPTION, label: t('tyres.swaps.noneOption') },
      ...SPARE_WHEEL_LOCATIONS.map((loc) => ({
        value: loc,
        label: t(`tyres.spare.locations.${loc}`),
      })),
    ],
    [t],
  );

  const handleSubmit = () => {
    setLocalError(null);

    let treadMm: number | null = null;
    if (hasTyre) {
      const parsed = readMetricField(tread, initTread, treadSpec, nf, false);
      if (parsed === undefined || (parsed !== null && (parsed < 0 || parsed > 50))) {
        setLocalError(t('tyres.tread.invalidValue'));
        return;
      }
      treadMm = parsed;
    }

    let pressureBar: number | null = null;
    if (hasTyre) {
      const parsed = readMetricField(pressure, initPressure, pressureSpec, nf, false);
      if (parsed === undefined || (parsed !== null && (parsed <= 0 || parsed > 10))) {
        setLocalError(t('tyres.spare.invalidPressure'));
        return;
      }
      pressureBar = parsed;
    }

    let maxSpeedKmh: number | null = null;
    if (isSpaceSaver) {
      const parsed = readMetricField(maxSpeed, initSpeed, speedSpec, nf, true);
      if (parsed === undefined || (parsed !== null && (parsed < 1 || parsed > 400))) {
        setLocalError(t('tyres.spare.invalidMaxSpeed'));
        return;
      }
      maxSpeedKmh = parsed;
    }

    let costCents: number | null = null;
    if (showCosts && purchaseCost.trim() !== '') {
      const parsed = parseMoneyToCents(purchaseCost, nf);
      if (parsed === null || parsed < 0) {
        setLocalError(t('tyres.spare.invalidCost'));
        return;
      }
      costCents = parsed;
    }

    const body: TyreSpareWheelInput = {
      kind,
      brand: hasTyre ? brand.trim() : '',
      model: hasTyre ? model.trim() : '',
      size: hasTyre ? size.trim() : '',
      dot: hasTyre ? dot.trim() : '',
      tread_mm: treadMm,
      wheel_type: hasTyre && wheelType !== EMPTY_OPTION ? wheelType : null,
      wheel_size: hasTyre ? wheelSize.trim() : '',
      location: hasTyre && location !== EMPTY_OPTION ? location : null,
      pressure_bar: pressureBar,
      max_speed_kmh: maxSpeedKmh,
      purchase_date: purchaseDate.trim() || null,
      last_checked_on: lastCheckedOn.trim() || null,
      ...(showCosts ? { purchase_cost_cents: costCents } : {}),
      ...(showNotes ? { notes: notes.trim() } : {}),
    };

    void onSubmit(body);
  };

  const displayError = localError ?? serverError;
  const editable = !isOffline && !isSaving;

  return (
    <View style={styles.container}>
      {isOffline ? (
        <Card style={styles.warningCard}>
          <Text style={styles.warningText}>{t('offline.writeDisabled')}</Text>
        </Card>
      ) : null}

      {displayError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{displayError}</Text>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SelectModal
          label={t('tyres.spare.fields.kind')}
          hint={hasTyre ? undefined : t('tyres.spare.noneHint')}
          placeholder={t('tyres.spare.kinds.full_size')}
          value={kind}
          options={kindOptions}
          searchable={false}
          disabled={!editable}
          onSelect={setKind}
          testID="spare-wheel-kind-select"
        />

        {hasTyre ? (
          <>
            <Field
              label={t('tyres.spare.fields.brand')}
              value={brand}
              onChangeText={setBrand}
              maxLength={120}
              editable={editable}
              testID="spare-wheel-brand-input"
            />
            <Field
              label={t('tyres.spare.fields.model')}
              value={model}
              onChangeText={setModel}
              maxLength={120}
              editable={editable}
              testID="spare-wheel-model-input"
            />
            <Field
              label={t('tyres.fields.size')}
              value={size}
              onChangeText={setSize}
              placeholder={t('tyres.spare.fields.sizePlaceholder')}
              maxLength={64}
              editable={editable}
              testID="spare-wheel-size-input"
            />
            <Field
              label={t('tyres.fields.dot')}
              value={dot}
              onChangeText={setDot}
              hint={t('tyres.spare.fields.dotHint')}
              maxLength={4}
              keyboardType="number-pad"
              editable={editable}
              testID="spare-wheel-dot-input"
            />
            <Field
              label={`${t('tyres.spare.fields.tread')} (${t(`units.${treadSpec.label}`)})`}
              value={tread}
              onChangeText={setTread}
              keyboardType="decimal-pad"
              editable={editable}
              testID="spare-wheel-tread-input"
            />
            <Field
              label={`${t('tyres.spare.fields.pressure')} (${t(`units.${pressureSpec.label}`)})`}
              value={pressure}
              onChangeText={setPressure}
              keyboardType="decimal-pad"
              editable={editable}
              testID="spare-wheel-pressure-input"
            />
            <SelectModal
              label={t('tyres.spare.fields.wheelType')}
              placeholder={t('tyres.swaps.noneOption')}
              value={wheelType}
              options={wheelTypeOptions}
              searchable={false}
              disabled={!editable}
              onSelect={setWheelType}
              testID="spare-wheel-type-select"
            />
            <Field
              label={t('tyres.spare.fields.wheelSize')}
              value={wheelSize}
              onChangeText={setWheelSize}
              placeholder={t('tyres.spare.fields.wheelSizePlaceholder')}
              maxLength={60}
              editable={editable}
              testID="spare-wheel-wheel-size-input"
            />
            <SelectModal
              label={t('tyres.spare.fields.location')}
              placeholder={t('tyres.swaps.noneOption')}
              value={location}
              options={locationOptions}
              searchable={false}
              disabled={!editable}
              onSelect={setLocation}
              testID="spare-wheel-location-select"
            />
            {isSpaceSaver ? (
              <Field
                label={`${t('tyres.spare.fields.maxSpeed')} (${t(`units.${speedSpec.label}`)})`}
                value={maxSpeed}
                onChangeText={setMaxSpeed}
                hint={t('tyres.spare.maxSpeedHint', {
                  speed: fmt.speed(SPACE_SAVER_HINT_KMH, distanceUnit),
                })}
                keyboardType="number-pad"
                editable={editable}
                testID="spare-wheel-max-speed-input"
              />
            ) : null}
          </>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Field
          label={t('tyres.fields.purchaseDate')}
          value={purchaseDate}
          onChangeText={setPurchaseDate}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
          editable={editable}
          testID="spare-wheel-purchase-date-input"
        />
        {showCosts ? (
          <Field
            label={t('tyres.spare.fields.purchaseCost')}
            value={purchaseCost}
            onChangeText={setPurchaseCost}
            keyboardType="decimal-pad"
            editable={editable}
            testID="spare-wheel-purchase-cost-input"
          />
        ) : null}
        <Field
          label={t('tyres.spare.fields.lastChecked')}
          value={lastCheckedOn}
          onChangeText={setLastCheckedOn}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          autoCorrect={false}
          editable={editable}
          testID="spare-wheel-last-checked-input"
        />
        {showNotes ? (
          <Field
            label={t('tyres.spare.fields.notes')}
            value={notes}
            onChangeText={setNotes}
            hint={markdownHint}
            multiline
            editable={editable}
            testID="spare-wheel-notes-input"
          />
        ) : null}
      </Card>

      <Button
        label={isSaving ? t('write.serviceLog.saving') : t('common.save')}
        loading={isSaving}
        disabled={isOffline}
        onPress={handleSubmit}
        testID="spare-wheel-save-button"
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
