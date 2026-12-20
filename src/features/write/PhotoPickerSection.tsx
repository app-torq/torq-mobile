import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { translateError } from '@/i18n/translateError';
import { Button, Card, colors, spacing, typography } from '@/theme';

import { type AttachmentEndpoint, uploadAttachment } from './uploadAttachment';

export interface PhotoPickerSectionProps {
  endpoint: AttachmentEndpoint;
  workLogEntryId?: number;
  phase?: 'before' | 'after';
  title?: string;
  allowPdf?: boolean;
  testIdPrefix?: string;
  onUploaded: () => void;
}

export function PhotoPickerSection({
  endpoint,
  workLogEntryId,
  phase,
  title,
  allowPdf = false,
  testIdPrefix = 'photo',
  onUploaded,
}: PhotoPickerSectionProps) {
  const { t } = useTranslation();
  const { serverUrl, token, userAgent, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxUploadMb = instance?.max_upload_mb ?? serverInfo?.max_upload_mb ?? 10;
  if (maxUploadMb === 0) {
    return (
      <Card>
        <Text style={styles.muted}>{t('write.photos.uploadsDisabled')}</Text>
      </Card>
    );
  }

  const pickAndUpload = async (source: 'camera' | 'library') => {
    if (!serverUrl || !token || isOffline) return;
    setError(null);

    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      setError(t('write.photos.permissionDenied'));
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const fileName = asset.fileName ?? `photo-${Date.now()}.jpg`;
    const mimeType = asset.mimeType ?? 'image/jpeg';

    setUploading(true);
    try {
      await uploadAttachment({
        serverUrl,
        token,
        userAgent,
        endpoint,
        uri: asset.uri,
        fileName,
        mimeType,
        workLogEntryId,
        phase,
      });
      onUploaded();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setUploading(false);
    }
  };

  const pickAndUploadPdf = async () => {
    if (!serverUrl || !token || isOffline) return;
    setError(null);

    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const fileName = asset.name || `document-${Date.now()}.pdf`;
    const mimeType = asset.mimeType || 'application/pdf';

    setUploading(true);
    try {
      await uploadAttachment({
        serverUrl,
        token,
        userAgent,
        endpoint,
        uri: asset.uri,
        fileName,
        mimeType,
        workLogEntryId,
        phase,
      });
      onUploaded();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{title ?? t('write.photos.addTitle')}</Text>
      {isOffline ? (
        <Text style={styles.muted}>{t('offline.writeDisabled')}</Text>
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Button
          label={uploading ? t('write.photos.uploading') : t('write.photos.takePhoto')}
          variant="secondary"
          disabled={isOffline || uploading}
          loading={uploading}
          onPress={() => void pickAndUpload('camera')}
          style={styles.button}
          testID={`${testIdPrefix}-camera-button`}
        />
        <Button
          label={t('write.photos.chooseLibrary')}
          variant="secondary"
          disabled={isOffline || uploading}
          onPress={() => void pickAndUpload('library')}
          style={styles.button}
          testID={`${testIdPrefix}-library-button`}
        />
      </View>
      {allowPdf ? (
        <Button
          label={t('write.photos.choosePdf')}
          variant="secondary"
          disabled={isOffline || uploading}
          onPress={() => void pickAndUploadPdf()}
          testID={`${testIdPrefix}-pdf-button`}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  muted: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
  },
});
