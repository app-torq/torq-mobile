import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, colors, radius, spacing, touchTarget, typography } from '@/theme';

const SCRIM_COLOR = 'rgba(9, 9, 11, 0.7)';
const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;
const SCAN_LINE_INSET = 16;

export interface QrScannerOverlayProps {
  title: string;
  torchOn: boolean;
  onToggleTorch: () => void;
  onClose: () => void;
  error: string | null;
  onScanAgain: () => void;
  paused: boolean;
  reduceMotion: boolean;
}

export function QrScannerOverlay({
  title,
  torchOn,
  onToggleTorch,
  onClose,
  error,
  onScanAgain,
  paused,
  reduceMotion,
}: QrScannerOverlayProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const viewfinderSize = Math.max(200, Math.min(264, width - spacing.xxl * 2));

  const [scanProgress] = useState(() => new Animated.Value(0));
  const showScanLine = !reduceMotion && !paused && !error;

  useEffect(() => {
    if (!showScanLine) {
      scanProgress.stopAnimation();
      return;
    }

    scanProgress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanProgress, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanProgress, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [scanProgress, showScanLine]);

  const scanLineTranslateY = scanProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [SCAN_LINE_INSET, viewfinderSize - SCAN_LINE_INSET - 2],
  });

  return (
    <View style={styles.root} pointerEvents="box-none">
      {/* Top translucent bar + upper scrim */}
      <View style={styles.topScrim}>
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, spacing.md) }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            testID="qr-close-button"
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.topTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          <View style={styles.topSpacer} />
        </View>
      </View>

      {/* Middle row: left scrim + viewfinder cutout + right scrim */}
      <View style={[styles.middleRow, { height: viewfinderSize }]}>
        <View style={styles.sideScrim} />
        <View
          style={[
            styles.viewfinder,
            { width: viewfinderSize, height: viewfinderSize },
          ]}
          testID="qr-viewfinder"
        >
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {showScanLine ? (
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: scanLineTranslateY }] },
              ]}
              testID="qr-scan-line"
            />
          ) : null}
        </View>
        <View style={styles.sideScrim} />
      </View>

      {/* Bottom scrim: helper text + torch button or error recovery card */}
      <View
        style={[
          styles.bottomScrim,
          { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md },
        ]}
      >
        {error ? (
          <Card
            style={styles.errorCard}
            accessibilityRole="alert"
            testID="qr-error-card"
          >
            <Text style={styles.errorText}>{error}</Text>
            <Button
              label={t('qr.scanAgain')}
              variant="secondary"
              onPress={onScanAgain}
              testID="qr-scan-again-button"
            />
          </Card>
        ) : (
          <View style={styles.bottomControls}>
            <Text style={styles.hintText}>{t('qr.hint')}</Text>
            <Pressable
              onPress={onToggleTorch}
              accessibilityRole="button"
              accessibilityState={{ selected: torchOn }}
              accessibilityLabel={
                torchOn ? t('qr.torchDisableA11y') : t('qr.torchEnableA11y')
              }
              style={({ pressed }) => [
                styles.torchButton,
                torchOn && styles.torchButtonActive,
                pressed && styles.pressed,
              ]}
              testID="qr-torch-toggle"
            >
              <Ionicons
                name={torchOn ? 'flashlight' : 'flashlight-outline'}
                size={22}
                color={torchOn ? colors.accentText : colors.text}
              />
              <Text
                style={[styles.torchLabel, torchOn && styles.torchLabelActive]}
              >
                {torchOn ? t('qr.torchOff') : t('qr.torchOn')}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  topScrim: {
    flex: 1,
    backgroundColor: SCRIM_COLOR,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: 'rgba(9, 9, 11, 0.45)',
  },
  iconBtn: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    borderRadius: radius.full,
    backgroundColor: 'rgba(24, 24, 27, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    ...typography.heading,
    color: colors.text,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.sm,
  },
  topSpacer: {
    width: touchTarget.min,
  },
  middleRow: {
    flexDirection: 'row',
  },
  sideScrim: {
    flex: 1,
    backgroundColor: SCRIM_COLOR,
  },
  viewfinder: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: colors.accent,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: radius.lg,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: radius.lg,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: radius.lg,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: radius.lg,
  },
  scanLine: {
    position: 'absolute',
    left: SCAN_LINE_INSET,
    right: SCAN_LINE_INSET,
    height: 2,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    opacity: 0.9,
  },
  bottomScrim: {
    flex: 1.3,
    backgroundColor: SCRIM_COLOR,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    justifyContent: 'space-between',
  },
  bottomControls: {
    alignItems: 'center',
    gap: spacing.xl,
  },
  hintText: {
    ...typography.body,
    color: colors.text,
    textAlign: 'center',
  },
  torchButton: {
    minHeight: touchTarget.min,
    minWidth: 164,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(24, 24, 27, 0.85)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  torchButtonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  torchLabel: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  torchLabelActive: {
    color: colors.accentText,
  },
  pressed: {
    opacity: 0.8,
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
