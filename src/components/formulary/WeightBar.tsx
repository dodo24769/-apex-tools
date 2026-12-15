import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Segmented } from '@/components/ui/Segmented';
import { usePatientWeight } from '@/state/PatientWeightContext';
import { colors, radii, spacing, touchTarget, typography } from '@/theme';
import type { WeightUnit } from '@/types';
import { parseNumber } from '@/utils/calculators';

const UNITS = [
  { id: 'g', label: 'g' },
  { id: 'kg', label: 'kg' },
] as const satisfies readonly { id: WeightUnit; label: string }[];

/**
 * The shared patient weight in one compact row, pinned above dose lists.
 * Doses show calculated amounts only while it holds a valid weight.
 */
export function WeightBar() {
  const { text, unit, setText, setUnit } = usePatientWeight();
  const invalid = text.trim() !== '' && parseNumber(text) === undefined;

  return (
    <View style={styles.bar}>
      <Text style={styles.label}>Patient weight</Text>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="Enter to calculate"
          placeholderTextColor={colors.textDisabled}
          selectionColor={colors.accent}
          style={[styles.input, invalid && styles.inputInvalid]}
          accessibilityLabel={`Patient weight in ${unit}`}
        />
        <Segmented options={UNITS} value={unit} onChange={setUnit} />
      </View>
      {invalid ? <Text style={styles.error}>Not a number, so no doses are calculated</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.xs,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
  },
  label: { ...typography.caption, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  input: {
    ...typography.heading,
    flex: 1,
    minHeight: touchTarget,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontVariant: ['tabular-nums'],
  },
  inputInvalid: { borderColor: colors.accent },
  error: { ...typography.caption, color: colors.accent },
});
