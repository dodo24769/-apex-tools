import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, touchTarget, typography } from '@/theme';

/**
 * A small set of mutually exclusive choices -- a unit, a drop factor. The row
 * wraps rather than scrolling sideways when the labels do not fit.
 */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: readonly { id: T; label: string }[];
  value: T | undefined;
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Pressable
              key={String(o.id)}
              accessibilityRole="radio"
              aria-checked={on}
              onPress={() => onChange(o.id)}
              style={({ pressed }) => [styles.seg, on && styles.segOn, pressed && !on && styles.segPressed]}>
              <Text style={[styles.segText, on && styles.segTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  seg: {
    minHeight: touchTarget - 8,
    minWidth: touchTarget,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  segOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  segPressed: { backgroundColor: colors.surfaceRaised },
  segText: { ...typography.label, color: colors.textSecondary },
  segTextOn: { color: colors.onAccent },
});
