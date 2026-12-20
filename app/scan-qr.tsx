import * as Linking from 'expo-linking';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, Text, Vibration, View } from 'react-native';

import { useAuth } from '@/auth';
import { parseTorqQr } from '@/features/qr/parseTorqQr';
import { QrScannerOverlay } from '@/features/qr/QrScannerOverlay';
import { Button, Card, colors, spacing, typography } from '@/theme';

import { QrScannerView, useCameraPermission } from '../modules/torq-qr-scanner/src';

function triggerScanHaptic(): void {
  try {
    Vibration.vibrate(40);
  } catch {
    // Some devices or test environments do not expose a vibrator.
  }
}

export default function ScanQrScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { serverUrl } = useAuth();
  const [permission, requestPermission] = useCameraPermission();

  const [locked, setLocked] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(Boolean(enabled));
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (locked) return;
    setLocked(true);
    setError(null);

    const parsed = parseTorqQr(data, serverUrl);
    if (parsed.kind === 'vehicle') {
      triggerScanHaptic();
      setTorchOn(false);
      router.replace({
        pathname: '/vehicles/[id]',
        params: { id: String(parsed.vehicleId) },
      });
      return;
    }

    if (parsed.kind === 'tool_location') {
      triggerScanHaptic();
      setTorchOn(false);
      router.replace({
        pathname: '/tools/locations/[id]',
        params: { id: String(parsed.locationId) },
      });
      return;
    }

    if (parsed.kind === 'tool_unit') {
      triggerScanHaptic();
      setTorchOn(false);
      router.replace({
        pathname: '/tools/units/[id]',
        params: { id: String(parsed.unitId) },
      });
      return;
    }

    if (parsed.kind === 'tool_compartment') {
      triggerScanHaptic();
      setTorchOn(false);
      router.replace({
        pathname: '/tools/compartments/[id]',
        params: { id: String(parsed.compartmentId) },
      });
      return;
    }

    if (parsed.kind === 'share') {
      triggerScanHaptic();
      setTorchOn(false);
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
        <Stack.Screen options={{ headerShown: true, title: t('qr.title') }} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Stack.Screen options={{ headerShown: true, title: t('qr.title') }} />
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
      <Stack.Screen options={{ headerShown: false, title: t('qr.title') }} />
      <QrScannerView
        style={styles.camera}
        enableTorch={torchOn}
        scanningEnabled={!locked}
        onQrScanned={locked ? undefined : (event) => handleBarcodeScanned(event.nativeEvent)}
      />
      <QrScannerOverlay
        title={t('qr.title')}
        torchOn={torchOn}
        onToggleTorch={() => setTorchOn((prev) => !prev)}
        onClose={() => router.back()}
        error={error}
        onScanAgain={() => {
          setError(null);
          setLocked(false);
        }}
        paused={locked}
        reduceMotion={reduceMotion}
      />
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
});
