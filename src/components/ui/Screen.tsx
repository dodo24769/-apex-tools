import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing, typography } from '@/theme';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  /** Set false for screens that manage their own list virtualisation. */
  scroll?: boolean;
  /**
   * Set false when a navigation header is already above the screen: the
   * header has taken the top safe area, and padding for it again leaves a
   * notch-sized gap on iOS. (Web has no inset, so this never shows there.)
   */
  insetTop?: boolean;
}

/**
 * The frame every screen sits in. It scrolls vertically only: there is no
 * horizontal ScrollView anywhere in the presentation layer, which is how the
 * no-table rule is kept -- content that would need to scroll sideways has to
 * be restructured into cards instead.
 */
export function Screen({ title, subtitle, children, scroll = true, insetTop = true }: ScreenProps) {
  // A subtitle alone still renders: a screen under a navigation header has
  // its title in that header and only needs the description here.
  const header =
    title || subtitle ? (
      <View style={styles.header}>
        {title ? (
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={insetTop ? ['top', 'left', 'right'] : ['left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>
          {header}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: spacing.xxxl,
    gap: layout.cardGap,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: spacing.xs },
  title: { ...typography.display, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary },
});
