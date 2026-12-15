/**
 * Colour tokens. Dark only -- the app has no light theme.
 *
 * Components reference ROLES (`surface`, `textSecondary`), never raw hex, so
 * a palette change is one edit here. There is deliberately no teal, green or
 * cyan anywhere in this file: "success" states use white-on-charcoal, and the
 * only saturated hue in the product is the red accent.
 */
export const palette = {
  black: '#121212',
  charcoal: '#1E1E1E',
  charcoalRaised: '#262626',
  slate: '#2D2D2D',
  white: '#FFFFFF',
  gray: '#A3A3A3',
  grayDim: '#6B6B6B',
  red: '#E50914',
  redDeep: '#B81D24',
  amber: '#F5A524',
} as const;

export const colors = {
  /** App canvas behind every screen. */
  background: palette.black,
  /** Cards, inputs, bottom sheets, modals. */
  surface: palette.charcoal,
  /** A surface sitting on a surface (pressed row, nested card). */
  surfaceRaised: palette.charcoalRaised,
  border: palette.slate,

  textPrimary: palette.white,
  textSecondary: palette.gray,
  textDisabled: palette.grayDim,

  /** Active tab, primary buttons, calculated figures, due badges. */
  accent: palette.red,
  accentPressed: palette.redDeep,
  onAccent: palette.white,

  /*
   * ICU status pills. Overdue and due-soon need to be told apart at a glance
   * on a ward, so amber is the one non-red hue allowed. Completed is
   * deliberately NOT green (the palette has none): it is a quiet neutral, so
   * finished work recedes and outstanding work stands out.
   */
  statusOverdue: palette.red,
  statusDueSoon: palette.amber,
  statusCompleted: palette.slate,
  onStatusCompleted: palette.gray,

  /** Unreviewed clinical content banner. Red, because it is a warning. */
  warning: palette.redDeep,
} as const;

export type ColorRole = keyof typeof colors;
