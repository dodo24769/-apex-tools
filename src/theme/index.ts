import { DarkTheme, type Theme } from 'expo-router';

import { colors } from './colors';

export { colors, palette } from './colors';
export type { ColorRole } from './colors';
export { layout, radii, spacing, touchTarget, typography } from './tokens';

/**
 * The navigation container's theme, derived from our tokens so headers, tab
 * bars and screen transitions never flash the library's default colours.
 */
export const navigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
    notification: colors.accent,
  },
};
