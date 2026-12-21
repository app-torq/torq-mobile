import * as DocumentPicker from 'expo-document-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { formatFileSize } from '@/features/export/downloadAttachment';
import {
  canUploadGeneralDocuments,
  defaultTitleFromFilename,
  writableLibraryVehicles,
} from '@/features/library/helpers';
import { useUploadLibraryDocument } from '@/features/library/mutations';
import { useVehicles } from '@/features/read/hooks';
import { translateError } from '@/i18n/translateError';
import { vehicleTitle } from '@/lib/useFormatter';
import {
  Button,
  Card,
  colors,
  Field,
  ScreenScrollView,
  SelectModal,
  spacing,
  type SelectOption,
  typography,
} from '@/theme';

const GENERAL_OPTION_VALUE = '__general__';

interface SelectedPdf {
  uri: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export default function UploadLibraryDocumentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ vehicleId?: string }>();
  const { user, instance } = useAuth();
  const { isOffline } = useOffline();

  const vehiclesQuery = useVehicles();
  const uploadMutation = useUploadLibraryDocument();

  const canGeneral = canUploadGeneralDocuments(user, instance);
  const writableVehicles = useMemo(
    () => writableLibraryVehicles(user, vehiclesQuery.data),
    [user, vehiclesQuery.data],
  );

  const vehicleOptions: SelectOption<string>[] = useMemo(() => {
    const opts: SelectOption<string>[] = [];
    if (canGeneral) {
      opts.push({ value: GENERAL_OPTION_VALUE, label: t('library.allVehicles') });
    }
    for (const v of writableVehicles) {
      opts.push({ value: String(v.id), label: vehicleTitle(v) });
    }
    return opts;
  }, [canGeneral, writableVehicles, t]);

  const defaultScope = useMemo(() => {
    if (
      params.vehicleId &&
      writableVehicles.some((v) => String(v.id) === params.vehicleId)
    ) {
      return params.vehicleId;
    }
    if (canGeneral) return GENERAL_OPTION_VALUE;
    return writableVehicles[0] ? String(writableVehicles[0].id) : GENERAL_OPTION_VALUE;
  }, [params.vehicleId, writableVehicles, canGeneral]);

  const [selectedFile, setSelectedFile] = useState<SelectedPdf | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [scope, setScope] = useState<string>(defaultScope);
  const [error, setError] = useState<string | null>(null);

  const maxUploadMb = instance?.library_max_upload_mb;

  const handlePickPdf = async () => {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setSelectedFile({
      uri: asset.uri,
      name: asset.name || 'document.pdf',
      size: asset.size,
      mimeType: asset.mimeType || 'application/pdf',
    });
    if (!title.trim() && asset.name) {
      setTitle(defaultTitleFromFilename(asset.name));
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError(t('library.upload.noFile'));
      return;
    }
    if (
      maxUploadMb &&
      maxUploadMb > 0 &&
      selectedFile.size &&
      selectedFile.size > maxUploadMb * 1024 * 1024
    ) {
      setError(t('library.form.maxSize', { max_mb: maxUploadMb }));
      return;
    }

    setError(null);
    const vehicleId = scope === GENERAL_OPTION_VALUE ? null : Number(scope);
    try {
      const doc = await uploadMutation.mutateAsync({
        uri: selectedFile.uri,
        fileName: selectedFile.name,
        mimeType: selectedFile.mimeType,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
        vehicleId: vehicleId !== null && Number.isFinite(vehicleId) ? vehicleId : null,
      });
      router.replace({ pathname: '/library/[id]', params: { id: String(doc.id) } });
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: t('library.upload.title') }} />
      <ScreenScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.card}>
          {error ? (
            <Text style={styles.errorText} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <View style={styles.fileSection}>
            <Text style={styles.label}>{t('library.form.file')}</Text>
            {selectedFile ? (
              <View style={styles.selectedFileBox}>
                <Text style={styles.fileName} numberOfLines={2}>
                  {selectedFile.name}
                </Text>
                {selectedFile.size !== undefined ? (
                  <Text style={styles.hint}>{formatFileSize(selectedFile.size)}</Text>
                ) : null}
              </View>
            ) : null}
            <Button
              label={
                selectedFile
                  ? t('library.upload.changeFile')
                  : t('library.upload.chooseFile')
              }
              variant="secondary"
              disabled={uploadMutation.isPending}
              onPress={() => void handlePickPdf()}
              testID="library-pick-pdf-button"
            />
            {maxUploadMb && maxUploadMb > 0 ? (
              <Text style={styles.hint}>
                {t('library.form.maxSize', { max_mb: maxUploadMb })}
              </Text>
            ) : null}
          </View>

          <Field
            label={t('library.form.title')}
            value={title}
            onChangeText={setTitle}
            placeholder={t('library.form.titlePlaceholder')}
            maxLength={200}
            editable={!uploadMutation.isPending}
            testID="library-upload-title-input"
          />

          <SelectModal
            label={t('library.form.vehicle')}
            placeholder={t('library.form.vehicle')}
            value={scope}
            options={vehicleOptions}
            onSelect={setScope}
            disabled={uploadMutation.isPending || vehicleOptions.length <= 1}
          />

          <Field
            label={t('library.form.note')}
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={3}
            maxLength={2000}
            editable={!uploadMutation.isPending}
            style={styles.noteInput}
            testID="library-upload-note-input"
          />

          <Button
            label={
              uploadMutation.isPending
                ? t('library.upload.uploading')
                : t('library.upload.submit')
            }
            loading={uploadMutation.isPending}
            disabled={isOffline || !selectedFile || uploadMutation.isPending}
            onPress={() => void handleUpload()}
            testID="library-upload-submit-button"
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
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  fileSection: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  selectedFileBox: {
    padding: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  fileName: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  noteInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
  },
});
