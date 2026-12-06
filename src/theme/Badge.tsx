import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing, typography } from './tokens';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}

const toneColors: Record<BadgeTone, { bg: string; text: string }> = {
  neutral: { bg: colors.surfaceElevated, text: colors.textSecondary },
  success: { bg: colors.successSurface, text: colors.success },
  warning: { bg: colors.warningSurface, text: colors.warning },
  danger: { bg: colors.dangerSurface, text: colors.danger },
  info: { bg: colors.infoSurface, text: colors.info },
};

export function Badge({ label, tone = 'neutral', style }: BadgeProps) {
  const palette = toneColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
  },
});
