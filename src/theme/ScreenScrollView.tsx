import React, { forwardRef } from 'react';
import { ScrollView, type ScrollViewProps, StyleSheet } from 'react-native';

import { useSafeInsets } from './safeArea';
import { spacing } from './tokens';

export interface ScreenScrollViewProps extends ScrollViewProps {
  /**
   * When false, skips adding bottom safe-area inset clearance (e.g. inside a
   * bottom tab navigator where the tab bar already clears the system nav bar).
   * Defaults to true.
   */
  safeBottom?: boolean;
}

function resolveBaseBottomPadding(
  contentContainerStyle: ScrollViewProps['contentContainerStyle'],
): number {
  const flat = StyleSheet.flatten(contentContainerStyle);
  if (typeof flat?.paddingBottom === 'number') return flat.paddingBottom;
  if (typeof flat?.paddingVertical === 'number') return flat.paddingVertical;
  if (typeof flat?.padding === 'number') return flat.padding;
  return spacing.lg;
}

/**
 * Vertical screen ScrollView that adds bottom safe-area inset clearance to
 * `contentContainerStyle` so primary action buttons and list tails stay above
 * the Android edge-to-edge gesture/navigation bar and iOS home indicator.
 */
export const ScreenScrollView = forwardRef<
  React.ComponentRef<typeof ScrollView>,
  ScreenScrollViewProps
>(function ScreenScrollView(
    { contentContainerStyle, safeBottom = true, ...rest },
    ref,
  ) {
    const insets = useSafeInsets();
    const baseBottom = resolveBaseBottomPadding(contentContainerStyle);
    const extraBottom = safeBottom ? insets.bottom : 0;

    return (
      <ScrollView
        ref={ref}
        {...rest}
        contentContainerStyle={
          extraBottom > 0
            ? [contentContainerStyle, { paddingBottom: baseBottom + extraBottom }]
            : contentContainerStyle
        }
      />
    );
  },
);
