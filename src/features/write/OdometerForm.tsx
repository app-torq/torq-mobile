import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { translateError } from '@/i18n/translateError';
import { distanceField, type NumberFormat, readDistance } from '@/lib/format';
import type { DistanceUnit } from '@/lib/units';
import { Button, Card, colors, Field, spacing, typography } from '@/theme';

import { todayIsoDate } from './mutations';

export interface OdometerSubmitPayload {
  odometer_km: number;
  reading_date: string;
  note?: string;
  confirm_decrease?: boolean;
  confirm_large_jump?: boolean;
}

export interface OdometerFormProps {
  currentOdometerKm: number;
  unit: DistanceUnit;
  numberFormat: NumberFormat;
  isOffline?: boolean;
  onSubmit: (payload: OdometerSubmitPayload) => Promise<void>;
}

type ConfirmKind = 'decrease' | 'large_jump' | null;

export function OdometerForm({
  currentOdometerKm,
  unit,
  numberFormat,
  isOffline = false,
  onSubmit,
}: OdometerFormProps) {
  const { t } = useTranslation();

  const initialField = distanceField(currentOdometerKm, unit, numberFormat);
  const [readingText, setReadingText] = useState(initialField.text);
  const [readingDate, setReadingDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmKind, setConfirmKind] = useState<ConfirmKind>(null);

  const submit = async (confirm?: { decrease?: boolean; largeJump?: boolean }) => {
    setError(null);
    const km = readDistance(readingText, initialField, unit, numberFormat);
    if (km === null || km < 0) {
      setError(t('write.odometer.invalidReading'));
      return;
    }

    setBusy(true);
    try {
      await onSubmit({
        odometer_km: km,
        reading_date: readingDate.trim() || todayIsoDate(),
        note: note.trim() || undefined,
        confirm_decrease: confirm?.decrease || undefined,
        confirm_large_jump: confirm?.largeJump || undefined,
      });
      setConfirmKind(null);
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === 'odometer.decrease_requires_confirmation') {
          setConfirmKind('decrease');
          setError(translateError(err));
          return;
        }
        if (err.code === 'odometer.large_jump_requires_confirmation') {
          setConfirmKind('large_jump');
          setError(translateError(err));
          return;
        }
      }
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      {isOffline ? (
        <Card style={styles.warningCard}>
          <Text style={styles.warningText}>{t('offline.writeDisabled')}</Text>
        </Card>
      ) : null}

      {error && !confirmKind ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      {confirmKind ? (
        <Card style={styles.warningCard} accessibilityRole="alert" testID="odometer-confirm-card">
          <Text style={styles.warningTitle}>
            {confirmKind === 'decrease'
              ? t('write.odometer.confirmDecreaseTitle')
              : t('write.odometer.confirmLargeJumpTitle')}
          </Text>
          {error ? <Text style={styles.warningText}>{error}</Text> : null}
          <Button
            label={
              confirmKind === 'decrease'
                ? t('write.odometer.confirmDecreaseButton')
                : t('write.odometer.confirmLargeJumpButton')
            }
            variant="danger"
            loading={busy}
            disabled={isOffline}
            onPress={() =>
              void submit({
                decrease: confirmKind === 'decrease',
                largeJump: confirmKind === 'large_jump',
              })
            }
            testID="odometer-confirm-button"
          />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Field
          label={t('write.odometer.readingLabel', { unit: t(`units.${unit}`) })}
          value={readingText}
          onChangeText={(text) => {
            setReadingText(text);
            setConfirmKind(null);
          }}
          placeholder={t('write.odometer.readingPlaceholder')}
          keyboardType="number-pad"
          editable={!busy && !isOffline}
          testID="odometer-reading-input"
        />

        <Field
          label={t('write.odometer.dateLabel')}
          value={readingDate}
          onChangeText={setReadingDate}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy && !isOffline}
          testID="odometer-date-input"
        />

        <Field
          label={t('write.odometer.noteLabel')}
          value={note}
          onChangeText={setNote}
          placeholder={t('write.odometer.notePlaceholder')}
          editable={!busy && !isOffline}
          testID="odometer-note-input"
        />

        <Button
          label={busy ? t('write.odometer.saving') : t('common.save')}
          loading={busy}
          disabled={isOffline}
          onPress={() => void submit()}
          testID="odometer-save-button"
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
