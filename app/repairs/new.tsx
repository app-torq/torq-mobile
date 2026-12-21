import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useVehicles } from '@/features/read/hooks';
import { useCreateRepair } from '@/features/write/mutations';
import { translateError } from '@/i18n/translateError';
import { vehicleTitle } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  radius,
  ScreenScrollView,
  spacing,
  touchTarget,
  typography,
  useMarkdownHint,
} from '@/theme';

export default function NewRepairScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useOffline();
  const markdownHint = useMarkdownHint();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const initialVehicleId = params.vehicleId ? Number(params.vehicleId) : null;

  const vehiclesQuery = useVehicles();
  const createRepair = useCreateRepair();

  const activeVehicles = (vehiclesQuery.data ?? []).filter((v) => !v.archived);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(
    initialVehicleId ?? activeVehicles[0]?.id ?? null,
  );
  const [title, setTitle] = useState('');
  const [symptom, setSymptom] = useState('');
  const [faultCodesText, setFaultCodesText] = useState('');
  const [specialTools, setSpecialTools] = useState('');
  const [procedureNotes, setProcedureNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const effectiveVehicleId = selectedVehicleId ?? activeVehicles[0]?.id ?? null;

  const handleSubmit = async () => {
    setError(null);
    if (!effectiveVehicleId) {
      setError(t('write.repair.vehicleRequired'));
      return;
    }
    if (!title.trim()) {
      setError(t('write.repair.titleRequired'));
      return;
    }

    const faultCodes = faultCodesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await createRepair.mutateAsync({
        vehicle_id: effectiveVehicleId,
        title: title.trim(),
        symptom: symptom.trim(),
        fault_codes: faultCodes,
        special_tools: specialTools.trim(),
        procedure_notes: procedureNotes.trim(),
        status: 'planned',
      });
      router.replace({
        pathname: '/repairs/[id]',
        params: { id: String(res.repair.id) },
      });
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('write.repair.newTitle') }} />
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
          <Text style={styles.label}>{t('write.repair.vehicleLabel')}</Text>
          <View style={styles.chipRow}>
            {activeVehicles.map((v) => {
              const selected = effectiveVehicleId === v.id;
              return (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedVehicleId(v.id)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {vehicleTitle(v)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Field
            label={t('write.repair.titleLabel')}
            value={title}
            onChangeText={setTitle}
            placeholder={t('write.repair.titlePlaceholder')}
            editable={!isOffline && !createRepair.isPending}
            testID="repair-title-input"
          />

          <Field
            label={t('write.repair.symptomLabel')}
            value={symptom}
            onChangeText={setSymptom}
            placeholder={t('write.repair.symptomPlaceholder')}
            hint={markdownHint}
            multiline
            editable={!isOffline && !createRepair.isPending}
          />

          <Field
            label={t('write.repair.faultCodesLabel')}
            value={faultCodesText}
            onChangeText={setFaultCodesText}
            placeholder={t('write.repair.faultCodesPlaceholder')}
            autoCapitalize="characters"
            editable={!isOffline && !createRepair.isPending}
          />

          <Field
            label={t('write.repair.specialToolsLabel')}
            value={specialTools}
            onChangeText={setSpecialTools}
            editable={!isOffline && !createRepair.isPending}
          />

          <Field
            label={t('write.repair.procedureLabel')}
            value={procedureNotes}
            onChangeText={setProcedureNotes}
            multiline
            editable={!isOffline && !createRepair.isPending}
          />

          <Button
            label={createRepair.isPending ? t('write.repair.saving') : t('common.save')}
            loading={createRepair.isPending}
            disabled={isOffline}
            onPress={() => void handleSubmit()}
            testID="repair-save-button"
          />
        </Card>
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
  label: {
    ...typography.caption,
    color: colors.textSecondary,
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
