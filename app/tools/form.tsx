import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import {
  buildPlacementOptions,
  decodePlacement,
  encodePlacement,
  makeToolSizeField,
  powerSourceLabel,
  readToolSizeField,
  standardLabel,
  TOOL_POWER_SOURCES,
  TOOL_STANDARDS,
  TOOL_STATUSES,
  toolStatusLabel,
  type PlacementKey,
  type Tool,
  type ToolSizeFieldState,
} from '@/features/tools/helpers';
import { useTool, useToolCategories, useToolStorage } from '@/features/tools/hooks';
import { useCreateTool, useReplaceTool } from '@/features/tools/mutations';
import { translateError } from '@/i18n/translateError';
import { parseNumber, toInputValue, type NumberFormat } from '@/lib/format';
import { prefsFromUser } from '@/lib/useFormatter';
import { toolSizeUnits, type ToolSizeUnit } from '@/lib/units';
import {
  Button,
  Card,
  colors,
  ErrorState,
  Field,
  LoadingState,
  OfflineBanner,
  radius,
  ScreenScrollView,
  SelectModal,
  spacing,
  touchTarget,
  typography,
} from '@/theme';

export default function ToolFormScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    id?: string;
    unitId?: string;
    compartmentId?: string;
  }>();

  const editId = params.id ? Number(params.id) : Number.NaN;
  const isEditing = Number.isFinite(editId) && editId > 0;
  const toolQuery = useTool(editId);

  const prefs = prefsFromUser(user);

  const defaultPlacement = useMemo<PlacementKey>(() => {
    const cId = params.compartmentId ? Number(params.compartmentId) : null;
    const uId = params.unitId ? Number(params.unitId) : null;
    return encodePlacement(
      uId && Number.isFinite(uId) ? uId : null,
      cId && Number.isFinite(cId) ? cId : null,
    );
  }, [params.unitId, params.compartmentId]);

  if (isEditing && toolQuery.isPending && !toolQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.actions.editTool') }} />
        <LoadingState />
      </View>
    );
  }

  if (isEditing && toolQuery.isError && !toolQuery.data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('tools.actions.editTool') }} />
        <ErrorState error={toolQuery.error} onRetry={() => void toolQuery.refetch()} />
      </View>
    );
  }

  const initialTool = isEditing ? toolQuery.data?.tool : undefined;

  return (
    <ToolFormBody
      key={initialTool ? `edit-${initialTool.id}` : 'create'}
      initialTool={initialTool}
      defaultPlacement={defaultPlacement}
      numberFormat={prefs.numberFormat}
    />
  );
}

interface ToolFormBodyProps {
  initialTool: Tool | undefined;
  defaultPlacement: PlacementKey;
  numberFormat: NumberFormat;
}

function ToolFormBody({ initialTool, defaultPlacement, numberFormat }: ToolFormBodyProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { isOffline } = useOffline();

  const storageQuery = useToolStorage();
  const categoriesQuery = useToolCategories();
  const createMutation = useCreateTool();
  const replaceMutation = useReplaceTool();

  const isEditing = Boolean(initialTool);
  const decimalSep: '.' | ',' = numberFormat === 'comma' ? ',' : '.';

  const initialSize = useMemo<ToolSizeFieldState>(
    () => makeToolSizeField(initialTool?.size_mm ?? null, initialTool?.standard ?? '', decimalSep),
    [initialTool?.size_mm, initialTool?.standard, decimalSep],
  );

  const [name, setName] = useState(initialTool?.name ?? '');
  const [category, setCategory] = useState(initialTool?.category ?? '');
  const [powerSource, setPowerSource] = useState(initialTool?.power_source ?? '');
  const [standard, setStandard] = useState(initialTool?.standard ?? '');
  const [sizeText, setSizeText] = useState(initialSize.text);
  const [sizeUnit, setSizeUnit] = useState<ToolSizeUnit>(initialSize.unit);
  const [brand, setBrand] = useState(initialTool?.brand ?? '');
  const [modelNumber, setModelNumber] = useState(initialTool?.model_number ?? '');
  const [voltageText, setVoltageText] = useState(
    toInputValue(initialTool?.voltage_v, numberFormat, 1),
  );
  const [material, setMaterial] = useState(initialTool?.material ?? '');
  const [notes, setNotes] = useState(initialTool?.notes ?? '');
  const [placement, setPlacement] = useState<PlacementKey>(
    initialTool
      ? encodePlacement(initialTool.unit_id, initialTool.compartment_id)
      : defaultPlacement,
  );
  const [status, setStatus] = useState<string>(initialTool?.status ?? 'available');
  const [statusPerson, setStatusPerson] = useState(initialTool?.status_person ?? '');
  const [statusDate, setStatusDate] = useState(initialTool?.status_date ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const placementOptions = useMemo(
    () => buildPlacementOptions(storageQuery.data, t),
    [storageQuery.data, t],
  );

  const powerSourceOptions = useMemo(
    () =>
      TOOL_POWER_SOURCES.map((ps) => ({
        value: ps,
        label: powerSourceLabel(ps, t),
      })),
    [t],
  );

  const standardOptions = useMemo(
    () =>
      TOOL_STANDARDS.map((std) => ({
        value: std,
        label: standardLabel(std, t),
      })),
    [t],
  );

  const statusOptions = useMemo(
    () =>
      TOOL_STATUSES.map((st) => ({
        value: st,
        label: toolStatusLabel(st, t),
      })),
    [t],
  );

  const availableSizeUnits = useMemo(() => toolSizeUnits(standard), [standard]);

  const handleStandardChange = (nextStandard: string) => {
    setStandard(nextStandard);
    const unitsForNext = toolSizeUnits(nextStandard);
    if (!unitsForNext.includes(sizeUnit)) {
      setSizeUnit(unitsForNext[0] ?? 'mm');
    }
  };

  const categorySuggestions = useMemo(() => {
    const all = categoriesQuery.data ?? [];
    const q = category.trim().toLowerCase();
    return all
      .filter((c) => !q || c.toLowerCase().includes(q))
      .filter((c) => c.toLowerCase() !== q)
      .slice(0, 8);
  }, [categoriesQuery.data, category]);

  const busy = createMutation.isPending || replaceMutation.isPending;
  const needsPerson = status === 'lent' || status === 'borrowed';

  const handleSubmit = async () => {
    setFormError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError(t('tools.validation.nameRequired'));
      return;
    }

    const sizeMm = readToolSizeField(sizeText, sizeUnit, initialSize);
    if (sizeMm === undefined || (sizeMm !== null && (sizeMm <= 0 || sizeMm > 100000))) {
      setFormError(t('tools.validation.invalidSize'));
      return;
    }

    let voltageV: number | null = null;
    if (voltageText.trim() !== '') {
      const parsedV = parseNumber(voltageText, numberFormat);
      if (parsedV === null || parsedV <= 0 || parsedV > 1000) {
        setFormError(t('tools.validation.invalidVoltage'));
        return;
      }
      voltageV = parsedV;
    }

    if (needsPerson && !statusPerson.trim()) {
      setFormError(t('tools.validation.personRequired'));
      return;
    }

    const { unit_id, compartment_id } = decodePlacement(placement);

    const body = {
      name: trimmedName,
      category: category.trim(),
      power_source: powerSource,
      size_mm: sizeMm,
      standard,
      brand: brand.trim(),
      model_number: modelNumber.trim(),
      voltage_v: voltageV,
      material: material.trim(),
      notes: notes.trim(),
      unit_id,
      compartment_id,
      status,
      status_person: needsPerson ? statusPerson.trim() : '',
      status_date: needsPerson && statusDate.trim() ? statusDate.trim() : null,
    };

    try {
      if (initialTool) {
        await replaceMutation.mutateAsync({ id: initialTool.id, body });
      } else {
        await createMutation.mutateAsync(body);
      }
      router.back();
    } catch (err) {
      setFormError(translateError(err));
    }
  };

  return (
    <ScreenScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen
        options={{
          title: isEditing ? t('tools.actions.editTool') : t('tools.actions.addTool'),
        }}
      />
      <OfflineBanner />

      {formError ? (
        <Card style={styles.errorCard} accessibilityRole="alert">
          <Text style={styles.errorText}>{formError}</Text>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Field
          label={t('tools.fields.name')}
          value={name}
          onChangeText={setName}
          editable={!isOffline && !busy}
          testID="tool-name-input"
        />

        <Field
          label={t('tools.fields.category')}
          value={category}
          onChangeText={setCategory}
          editable={!isOffline && !busy}
          testID="tool-category-input"
        />
        {categorySuggestions.length > 0 ? (
          <View style={styles.suggestionRow}>
            {categorySuggestions.map((cat) => (
              <Pressable
                key={cat}
                accessibilityRole="button"
                onPress={() => setCategory(cat)}
                style={styles.suggestionChip}
              >
                <Text style={styles.suggestionText}>{cat}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <SelectModal
          label={t('tools.fields.place')}
          placeholder={t('tools.fields.notStored')}
          value={placement}
          options={placementOptions}
          disabled={isOffline || busy}
          onSelect={setPlacement}
        />

        <SelectModal
          label={t('tools.fields.status')}
          placeholder={t('tools.fields.status')}
          value={status}
          options={statusOptions}
          disabled={isOffline || busy}
          onSelect={setStatus}
        />

        {needsPerson ? (
          <>
            <Field
              label={t('tools.fields.statusPerson')}
              value={statusPerson}
              onChangeText={setStatusPerson}
              editable={!isOffline && !busy}
              testID="tool-status-person-input"
            />
            <Field
              label={t('tools.fields.statusDate')}
              value={statusDate}
              onChangeText={setStatusDate}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              editable={!isOffline && !busy}
            />
          </>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <SelectModal
          label={t('tools.fields.standard')}
          placeholder={t('tools.standards.none')}
          value={standard}
          options={standardOptions}
          disabled={isOffline || busy}
          onSelect={handleStandardChange}
        />

        <Field
          label={t('tools.fields.size')}
          value={sizeText}
          onChangeText={setSizeText}
          hint={standard === 'sae' ? t('tools.fields.sizeHint') : undefined}
          autoCapitalize="none"
          editable={!isOffline && !busy}
          testID="tool-size-input"
        />

        <View style={styles.unitRow}>
          {availableSizeUnits.map((u) => {
            const selected = sizeUnit === u;
            return (
              <Pressable
                key={u}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setSizeUnit(u)}
                style={[styles.unitChip, selected && styles.unitChipActive]}
              >
                <Text style={[styles.unitChipText, selected && styles.unitChipTextActive]}>
                  {t(`units.${u}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SelectModal
          label={t('tools.fields.powerSource')}
          placeholder={t('tools.powerSources.none')}
          value={powerSource}
          options={powerSourceOptions}
          disabled={isOffline || busy}
          onSelect={setPowerSource}
        />

        <Field
          label={t('tools.fields.brand')}
          value={brand}
          onChangeText={setBrand}
          editable={!isOffline && !busy}
        />
        <Field
          label={t('tools.fields.modelNumber')}
          value={modelNumber}
          onChangeText={setModelNumber}
          autoCapitalize="characters"
          editable={!isOffline && !busy}
        />
        <Field
          label={t('tools.fields.voltage')}
          value={voltageText}
          onChangeText={setVoltageText}
          keyboardType="decimal-pad"
          editable={!isOffline && !busy}
        />
        <Field
          label={t('tools.fields.material')}
          value={material}
          onChangeText={setMaterial}
          editable={!isOffline && !busy}
        />
        <Field
          label={t('tools.fields.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={4}
          editable={!isOffline && !busy}
        />
      </Card>

      <Button
        label={t('common.save')}
        loading={busy}
        disabled={isOffline}
        onPress={() => void handleSubmit()}
        testID="tool-save-button"
      />
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  errorCard: {
    borderColor: colors.danger,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
  card: {
    gap: spacing.sm,
  },
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  suggestionChip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  suggestionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  unitRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  unitChip: {
    minHeight: touchTarget.min,
    minWidth: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitChipActive: {
    backgroundColor: colors.warningSurface,
    borderColor: colors.accent,
  },
  unitChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  unitChipTextActive: {
    color: colors.accent,
  },
});
