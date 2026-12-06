/**
 * Single dark theme tokens (Constitution: slate/zinc dark palette, no light mode).
 * Designed for high contrast and one-handed / gloved garage use.
 */
export const colors = {
  // Zinc surfaces (darkest to elevated)
  bg: '#09090b', // zinc-950
  surface: '#18181b', // zinc-900
  surfaceElevated: '#27272a', // zinc-800
  border: '#3f3f46', // zinc-700
  borderSubtle: '#27272a', // zinc-800

  // Text
  text: '#fafafa', // zinc-50
  textSecondary: '#a1a1aa', // zinc-400
  textMuted: '#71717a', // zinc-500

  // Brand / accent (amber, matching torq web)
  accent: '#f59e0b', // amber-500
  accentPressed: '#d97706', // amber-600
  accentText: '#09090b',

  // Semantic states
  success: '#22c55e', // green-500
  successSurface: '#052e16',
  warning: '#eab308', // yellow-500
  warningSurface: '#422006',
  danger: '#ef4444', // red-500
  dangerSurface: '#450a0a',
  info: '#38bdf8', // sky-400
  infoSurface: '#082f49',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  full: 9999,
} as const;

export const touchTarget = {
  /** Minimum 48 dp / 48 pt touch target for gloved garage use. */
  min: 48,
} as const;

export const typography = {
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
  },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  metric: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums' as const],
  },
} as const;
