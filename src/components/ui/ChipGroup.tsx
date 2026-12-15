import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, touchTarget, typography } from '@/theme';

/** Multi-select chips. They wrap onto new lines; nothing scrolls sideways. */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  error,
}: {
  options: readonly { id: T; label: string }[];
  value: readonly T[];
  onChange: (next: T[]) => void;
  error?: string;
}) {
  const toggle = (id: T) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {options.map((o) => {
          const on = value.includes(o.id);
          return (
            <Pressable
              key={o.id}
              accessibilityRole="checkbox"
              aria-checked={on}
              onPress={() => toggle(o.id)}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.chipPressed]}>
              {on ? <Ionicons aria-hidden name="checkmark" size={16} color={colors.onAccent} /> : null}
              <Text style={[styles.label, on && styles.labelOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: touchTarget - 8,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.pill,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipPressed: { opacity: 0.85 },
  label: { ...typography.label, color: colors.textSecondary, flexShrink: 1 },
  labelOn: { color: colors.onAccent },
  error: { ...typography.caption, color: colors.accent },
});
