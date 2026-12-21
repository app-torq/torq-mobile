import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import {
  DEFAULT_INSPECTION_LEAD_DAYS,
  type InspectionType,
} from '@/features/inspections/helpers';
import { useInspectionTypes } from '@/features/inspections/hooks';
import {
  useCreateInspectionType,
  useUpdateInspectionType,
} from '@/features/inspections/mutations';
import { translateError } from '@/i18n/translateError';
import {
  Button,
  Card,
  colors,
  Field,
  LoadingState,
  ScreenScrollView,
  spacing,
  typography,
} from '@/theme';

interface FormInnerProps {
  vehicleId: number;
  existing?: InspectionType;
}

function InspectionTypeFormInner({ vehicleId, existing }: FormInnerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useOffline();
  const isEdit = Boolean(existing);

  const createType = useCreateInspectionType(vehicleId);
  const updateType = useUpdateInspectionType(vehicleId, existing?.id ?? 0);

  const [name, setName] = useState(existing?.name ?? '');
  const [intervalMonths, setIntervalMonths] = useState(
    existing ? String(existing.interval_months) : '24',
  );
  const [leadDays, setLeadDays] = useState(
    existing ? String(existing.lead_days) : String(DEFAULT_INSPECTION_LEAD_DAYS),
  );
  const [error, setError] = useState<string | null>(null);

  const busy = createType.isPending || updateType.isPending;

  const handleSave = async () => {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('inspections.types.validationName'));
      return;
    }

    const parsedInterval = Number.parseInt(intervalMonths.trim(), 10);
    if (!Number.isFinite(parsedInterval) || parsedInterval < 1 || parsedInterval > 120) {
      setError(t('inspections.types.validationInterval'));
      return;
    }

    const trimmedLead = leadDays.trim();
    let parsedLead: number | undefined;
    if (trimmedLead.length > 0) {
      const value = Number.parseInt(trimmedLead, 10);
      if (!Number.isFinite(value) || value < 0 || value > 365) {
        setError(t('inspections.types.validationLeadDays'));
        return;
      }
      parsedLead = value;
    }

    try {
      const payload = {
        name: trimmedName,
        interval_months: parsedInterval,
        ...(parsedLead !== undefined ? { lead_days: parsedLead } : {}),
      };
      if (isEdit) {
        await updateType.mutateAsync(payload);
      } else {
        await createType.mutateAsync(payload);
      }
      router.back();
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Card style={styles.card}>
        {error ? (
          <Text style={styles.errorText} accessibilityRole="alert" testID="inspection-type-error">
            {error}
          </Text>
        ) : null}

        <Field
          label={t('inspections.types.name')}
          value={name}
          onChangeText={setName}
          maxLength={60}
          hint={t('inspections.types.nameHint')}
          autoCapitalize="words"
          testID="inspection-type-name-input"
        />

        <Field
          label={t('inspections.types.interval')}
          value={intervalMonths}
          onChangeText={setIntervalMonths}
          keyboardType="number-pad"
          hint={t('inspections.types.intervalHint')}
          testID="inspection-type-interval-input"
        />

        <Field
          label={t('inspections.types.leadDays')}
          value={leadDays}
          onChangeText={setLeadDays}
          keyboardType="number-pad"
          hint={t('inspections.types.leadDaysHint')}
          testID="inspection-type-lead-days-input"
        />

        <View style={styles.actions}>
          <Button
            label={t('common.cancel')}
            variant="ghost"
            disabled={busy}
            onPress={() => router.back()}
            style={styles.actionBtn}
          />
          <Button
            label={busy ? t('common.saving') : t('common.save')}
            disabled={isOffline || busy}
            loading={busy}
            onPress={() => void handleSave()}
            style={styles.actionBtn}
            testID="inspection-type-save-button"
          />
        </View>
      </Card>
    </ScreenScrollView>
  );
}

export default function InspectionTypeFormScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; typeId?: string }>();
  const vehicleId = Number(params.id);
  const typeId = params.typeId ? Number(params.typeId) : null;
  const isEdit = typeId !== null && Number.isFinite(typeId) && typeId > 0;

  const typesQuery = useInspectionTypes(vehicleId);
  const existing = isEdit ? typesQuery.data?.find((item) => item.id === typeId) : undefined;
  const title = isEdit ? t('inspections.types.edit') : t('inspections.types.add');

  if (isEdit && typesQuery.isPending && !existing) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title }} />
        <LoadingState />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title }} />
      <InspectionTypeFormInner
        key={existing ? `edit-${existing.id}` : 'new'}
        vehicleId={vehicleId}
        existing={existing}
      />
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
  },
  card: {
    gap: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
});
