import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, spacing } from './tokens';

export interface CardProps extends ViewProps {
  padded?: boolean;
}

export function Card({ padded = true, style, ...rest }: CardProps) {
  return <View style={[styles.card, padded && styles.padded, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  padded: {
    padding: spacing.lg,
  },
});
