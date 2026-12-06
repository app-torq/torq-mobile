import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth';
import { parseTorqQr } from '@/features/qr/parseTorqQr';
import { Button, Card, colors, spacing, typography } from '@/theme';

export default function ScanQrScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { serverUrl } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();

  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (locked) return;
    setLocked(true);
    setError(null);

    const parsed = parseTorqQr(data, serverUrl);
    if (parsed.kind === 'vehicle') {
      router.replace({
        pathname: '/vehicles/[id]',
        params: { id: String(parsed.vehicleId) },
      });
      return;
    }

    if (parsed.kind === 'share') {
      void Linking.openURL(parsed.url);
      router.back();
      return;
    }

    if (parsed.kind === 'wrong_server') {
      setError(t('qr.wrongServer', { origin: parsed.origin }));
      return;
    }

    setError(t('qr.invalidCode'));
  };

  if (!permission) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: t('qr.title') }} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Stack.Screen options={{ title: t('qr.title') }} />
        <Card style={styles.permCard}>
          <Text style={styles.title}>{t('qr.permissionTitle')}</Text>
          <Text style={styles.subtitle}>{t('qr.permissionBody')}</Text>
          <Button
            label={t('qr.grantPermission')}
            onPress={() => void requestPermission()}
            testID="qr-grant-permission-button"
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('qr.title') }} />
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={locked ? undefined : handleBarcodeScanned}
      />

      <View style={styles.overlay}>
        {error ? (
          <Card style={styles.errorCard} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            <Button
              label={t('qr.scanAgain')}
              variant="secondary"
              onPress={() => {
                setError(null);
                setLocked(false);
              }}
            />
          </Card>
        ) : (
          <Card style={styles.hintCard}>
            <Text style={styles.hintText}>{t('qr.hint')}</Text>
          </Card>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    padding: spacing.lg,
    justifyContent: 'center',
  },
  permCard: {
    gap: spacing.md,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xxl,
  },
  hintCard: {
    backgroundColor: 'rgba(24, 24, 27, 0.9)',
  },
  hintText: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: colors.dangerSurface,
    borderColor: colors.danger,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
  },
});
