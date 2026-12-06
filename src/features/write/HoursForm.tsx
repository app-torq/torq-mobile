import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { isApiError } from '@/api/errors';
import { translateError } from '@/i18n/translateError';
import { hoursToInput, type NumberFormat, parseHours } from '@/lib/format';
import { Button, Card, colors, Field, spacing, typography } from '@/theme';

import { todayIsoDate } from './mutations';

export interface HoursSubmitPayload {
  hours: number;
  reading_date: string;
  note?: string;
  confirm_decrease?: boolean;
  confirm_large_jump?: boolean;
}

export interface HoursFormProps {
  meterName: string;
  currentHours: number;
  numberFormat: NumberFormat;
  isOffline?: boolean;
  onSubmit: (payload: HoursSubmitPayload) => Promise<void>;
}

type ConfirmKind = 'decrease' | 'large_jump' | null;

export function HoursForm({
  meterName,
  currentHours,
  numberFormat,
  isOffline = false,
  onSubmit,
}: HoursFormProps) {
  const { t } = useTranslation();

  const [readingText, setReadingText] = useState(hoursToInput(currentHours, numberFormat));
  const [readingDate, setReadingDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmKind, setConfirmKind] = useState<ConfirmKind>(null);

  const submit = async (confirm?: { decrease?: boolean; largeJump?: boolean }) => {
    setError(null);
    const parsed = parseHours(readingText, numberFormat);
    if (parsed === null || parsed === undefined || parsed < 0) {
      setError(t('write.hours.invalidReading'));
      return;
    }

    setBusy(true);
    try {
      await onSubmit({
        hours: parsed,
        reading_date: readingDate.trim() || todayIsoDate(),
        note: note.trim() || undefined,
        confirm_decrease: confirm?.decrease || undefined,
        confirm_large_jump: confirm?.largeJump || undefined,
      });
      setConfirmKind(null);
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === 'hour_meter.decrease_requires_confirmation') {
          setConfirmKind('decrease');
          setError(translateError(err));
          return;
        }
        if (err.code === 'hour_meter.large_jump_requires_confirmation') {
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
        <Card style={styles.warningCard} accessibilityRole="alert" testID="hours-confirm-card">
          <Text style={styles.warningTitle}>
            {confirmKind === 'decrease'
              ? t('write.hours.confirmDecreaseTitle')
              : t('write.hours.confirmLargeJumpTitle')}
          </Text>
          {error ? <Text style={styles.warningText}>{error}</Text> : null}
          <Button
            label={
              confirmKind === 'decrease'
                ? t('write.hours.confirmDecreaseButton')
                : t('write.hours.confirmLargeJumpButton')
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
            testID="hours-confirm-button"
          />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Text style={styles.meterName}>{meterName}</Text>

        <Field
          label={t('write.hours.readingLabel')}
          value={readingText}
          onChangeText={(text) => {
            setReadingText(text);
            setConfirmKind(null);
          }}
          placeholder={t('write.hours.readingPlaceholder')}
          keyboardType="decimal-pad"
          editable={!busy && !isOffline}
          testID="hours-reading-input"
        />

        <Field
          label={t('write.hours.dateLabel')}
          value={readingDate}
          onChangeText={setReadingDate}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy && !isOffline}
          testID="hours-date-input"
        />

        <Field
          label={t('write.hours.noteLabel')}
          value={note}
          onChangeText={setNote}
          placeholder={t('write.hours.notePlaceholder')}
          editable={!busy && !isOffline}
          testID="hours-note-input"
        />

        <Button
          label={busy ? t('write.hours.saving') : t('common.save')}
          loading={busy}
          disabled={isOffline}
          onPress={() => void submit()}
          testID="hours-save-button"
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
  meterName: {
    ...typography.heading,
    color: colors.text,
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
