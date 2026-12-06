import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, spacing, touchTarget, typography } from './tokens';

export interface ListRowProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  subtitle?: string | null;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function ListRow({
  title,
  subtitle,
  trailing,
  onPress,
  style,
  accessibilityLabel,
  ...rest
}: ListRowProps) {
  const content = (
    <View style={[styles.row, style]}>
      <View style={styles.textCol}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
      {...rest}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  trailing: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  pressed: {
    backgroundColor: colors.surfaceElevated,
  },
});
