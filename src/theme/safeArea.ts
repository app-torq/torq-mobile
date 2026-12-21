import { useContext } from 'react';
import { type EdgeInsets, SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { spacing } from './tokens';

const ZERO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Returns the current safe-area insets, falling back to zero when rendered
 * outside a SafeAreaProvider (such as in isolated unit tests).
 */
export function useSafeInsets(): EdgeInsets {
  return useContext(SafeAreaInsetsContext) ?? ZERO_INSETS;
}

/**
 * Bottom padding that clears the system gesture/navigation bar under Android
 * edge-to-edge (and the iOS home indicator) while keeping `basePadding` of
 * visual breathing room.
 */
export function useBottomSafePadding(basePadding: number = spacing.lg): number {
  const insets = useSafeInsets();
  return basePadding + insets.bottom;
}
