import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CalcResult } from '@/types';
import { colors, layout, radii, spacing, typography } from '@/theme';
import { formatFigure } from '@/utils/calculators';

export interface Figure {
  label: string;
  value: number;
  unit: string;
  /** The answer the clinician acts on; rendered large, in the accent colour. */
  primary?: boolean;
}

/**
 * The output of every calculator. A refusal renders its reason where the
 * figure would be -- never a zero, never a dash that could be misread as an
 * empty result. Warnings sit above the figures, and the working is one tap
 * away so any number can be checked by hand.
 */
export function ResultCard<T>({ result, figures }: { result: CalcResult<T>; figures: (value: T) => Figure[] }) {
  const [showWorking, setShowWorking] = useState(false);

  if (!result.ok) {
    return (
      <View style={[styles.card, styles.pending]} accessibilityLiveRegion="polite">
        <Text style={styles.pendingText}>{result.reason}</Text>
      </View>
    );
  }

  const figs = figures(result.value);

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      {result.warnings.map((w) => (
        <View key={w} style={styles.warning} accessibilityRole="alert">
          <Text style={styles.warningText}>{w}</Text>
        </View>
      ))}

      {figs.map((fig) => (
        <View key={fig.label} style={styles.figureRow}>
          <Text style={styles.figureLabel}>{fig.label}</Text>
          <Text style={fig.primary ? styles.primary : styles.secondary} selectable>
            {formatFigure(fig.value)}
            <Text style={fig.primary ? styles.primaryUnit : styles.secondaryUnit}> {fig.unit}</Text>
          </Text>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        aria-expanded={showWorking}
        onPress={() => setShowWorking((s) => !s)}
        style={styles.workingToggle}
        hitSlop={8}>
        <Text style={styles.workingToggleText}>{showWorking ? 'Hide working' : 'Show working'}</Text>
      </Pressable>
      {showWorking
        ? result.steps.map((s, i) => (
            <Text key={i} style={styles.step} selectable>
              {s}
            </Text>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.md,
  },
  pending: { borderStyle: 'dashed', borderWidth: 1 },
  pendingText: { ...typography.body, color: colors.textSecondary },
  warning: {
    borderLeftColor: colors.accent,
    borderLeftWidth: 3,
    paddingLeft: spacing.md,
    paddingVertical: spacing.xs,
  },
  warningText: { ...typography.body, color: colors.textPrimary },
  figureRow: { gap: spacing.xxs },
  figureLabel: { ...typography.caption, color: colors.textSecondary },
  primary: { ...typography.figure, fontSize: 34, lineHeight: 40, color: colors.accent },
  primaryUnit: { ...typography.heading, color: colors.accent, fontFamily: undefined },
  secondary: { ...typography.figure, fontSize: 20, lineHeight: 26, color: colors.textPrimary },
  secondaryUnit: { ...typography.label, color: colors.textSecondary, fontFamily: undefined },
  workingToggle: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  workingToggleText: { ...typography.label, color: colors.accent },
  step: { ...typography.caption, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
});
