import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, touchTarget, typography } from '@/theme';

/**
 * Single choice as stacked full-width rows -- never a grid or a dropdown.
 * The labels here are long ("Licensed Veterinarian (Exotic / Wildlife)"),
 * and a full-width row lets them wrap instead of truncating.
 */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  /** Heading above the list; also names the group for screen readers. */
  label?: string;
  options: readonly { id: T; label: string }[];
  value: T | undefined;
  onChange: (id: T) => void;
  error?: string;
}) {
  return (
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {label ? <Text style={styles.heading}>{label}</Text> : null}
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            aria-checked={selected}
            onPress={() => onChange(o.id)}
            style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && styles.rowPressed]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>{o.label}</Text>
            <Ionicons aria-hidden
              name={selected ? 'radio-button-on' : 'radio-button-off'}
              size={22}
              color={selected ? colors.accent : colors.textDisabled}
            />
          </Pressable>
        );
      })}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  heading: { ...typography.label, color: colors.textSecondary },
  row: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  rowSelected: { borderColor: colors.accent },
  rowPressed: { backgroundColor: colors.surfaceRaised },
  label: { ...typography.body, color: colors.textSecondary, flex: 1 },
  labelSelected: { color: colors.textPrimary, fontWeight: '600' },
  error: { ...typography.caption, color: colors.accent },
});
