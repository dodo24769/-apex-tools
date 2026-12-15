import { StyleSheet, Text, TextInput, View } from 'react-native';

import { parseNumber } from '@/utils/calculators';
import { colors, radii, spacing, touchTarget, typography } from '@/theme';

/**
 * A numeric input that keeps the text exactly as typed and parses it with the
 * calculators' own `parseNumber`. Holding the raw string (not a number) is what
 * lets "0." and "0,0" survive mid-typing, and it means the field can say
 * "not a number" instead of silently treating "1.2.3" as blank.
 */
export function NumberField({
  label,
  unit,
  value,
  onChangeText,
  placeholder,
  hint,
}: {
  label: string;
  /** Shown inside the field, right-aligned, e.g. "mg/kg". */
  unit?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  const invalid = value.trim() !== '' && parseNumber(value) === undefined;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, invalid && styles.boxInvalid]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder={placeholder}
          placeholderTextColor={colors.textDisabled}
          selectionColor={colors.accent}
          style={styles.input}
          accessibilityLabel={unit ? `${label} in ${unit}` : label}
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      {invalid ? (
        <Text style={styles.error}>Not a number</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  box: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  boxInvalid: { borderColor: colors.accent },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: touchTarget,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.label, color: colors.textSecondary },
  error: { ...typography.caption, color: colors.accent },
  hint: { ...typography.caption, color: colors.textSecondary },
});
