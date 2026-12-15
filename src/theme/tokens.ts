import { Platform, type TextStyle } from 'react-native';

/** 4-pt spacing scale. Use the names, not the numbers. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

/**
 * Minimum touch target. A clinician gloved, or holding an animal, needs more
 * than the 44pt platform minimum; 48 is the floor for anything tappable.
 */
export const touchTarget = 48;

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/**
 * Type scale. `figure` is for calculated doses and volumes: tabular digits in
 * a monospace face so a column of mL values lines up and a 1 never reads as a 7.
 */
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  figure: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    fontFamily: mono,
    fontVariant: ['tabular-nums'],
  },
  /*
   * `satisfies` rather than `as const`: it keeps the literal font weights but
   * checks every entry against React Native's TextStyle. `as const` made
   * fontVariant a readonly tuple, which TextStyle rejects -- and that single
   * mismatch broke type inference for every stylesheet spreading these tokens.
   */
} satisfies Record<string, TextStyle>;

export const layout = {
  screenPaddingX: spacing.lg,
  cardPadding: spacing.lg,
  /** Gap between stacked cards -- the no-table layout depends on this rhythm. */
  cardGap: spacing.md,
  /** Readable measure on tablets; content never stretches wider. */
  maxContentWidth: 720,
} as const;
