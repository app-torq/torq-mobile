import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, Text, Vibration, View } from 'react-native';

import { DeviceLinkServerError, useAuth } from '@/auth';
import { parsePairQr } from '@/features/qr/parsePairQr';
import { QrScannerOverlay } from '@/features/qr/QrScannerOverlay';
import { translateError } from '@/i18n/translateError';
import { Button, Card, colors, spacing, typography } from '@/theme';

import { QrScannerView, useCameraPermission } from '../../modules/torq-qr-scanner/src';

function triggerScanHaptic(): void {
  try {
    Vibration.vibrate(40);
  } catch {
    // Some devices or test environments do not expose a vibrator.
  }
}

export default function PairQrScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signInWithDeviceLink } = useAuth();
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

  const handleQrScanned = async ({ data }: { data: string }) => {
    if (locked) return;
    setLocked(true);
    setError(null);

    const parsed = parsePairQr(data);
    if (!parsed.ok) {
      setError(t('onboarding.pairQr.invalidCode'));
      return;
    }

    triggerScanHaptic();
    setTorchOn(false);

    try {
      await signInWithDeviceLink({
        serverUrl: parsed.serverUrl,
        code: parsed.code,
      });
    } catch (err) {
      if (err instanceof DeviceLinkServerError) {
        if (err.reason === 'pairing_unsupported') {
          setError(t('onboarding.pairQr.serverTooOld'));
        } else {
          setError(t(`onboarding.server.errors.${err.reason}`));
        }
        return;
      }
      setError(translateError(err));
    }
  };

  if (!permission) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: true, title: t('onboarding.pairQr.title') }} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Stack.Screen options={{ headerShown: true, title: t('onboarding.pairQr.title') }} />
        <Card style={styles.permCard}>
          <Text style={styles.title}>{t('qr.permissionTitle')}</Text>
          <Text style={styles.subtitle}>{t('onboarding.pairQr.permissionBody')}</Text>
          <Button
            label={t('qr.grantPermission')}
            onPress={() => void requestPermission()}
            testID="pair-qr-grant-permission-button"
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, title: t('onboarding.pairQr.title') }} />
      <QrScannerView
        style={styles.camera}
        enableTorch={torchOn}
        scanningEnabled={!locked}
        onQrScanned={locked ? undefined : (event) => void handleQrScanned(event.nativeEvent)}
      />
      <QrScannerOverlay
        title={t('onboarding.pairQr.title')}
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
