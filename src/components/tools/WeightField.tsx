import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NumberField } from '@/components/ui/NumberField';
import { Segmented } from '@/components/ui/Segmented';
import { usePatientWeight } from '@/state/PatientWeightContext';
import { colors, spacing, typography } from '@/theme';
import type { WeightUnit } from '@/types';

const UNITS = [
  { id: 'g', label: 'g' },
  { id: 'kg', label: 'kg' },
] as const satisfies readonly { id: WeightUnit; label: string }[];

/** The shared patient weight, editable from any tool. */
export function WeightField({ label = 'Patient weight' }: { label?: string }) {
  const { text, unit, setText, setUnit, clear } = usePatientWeight();

  return (
    <View style={styles.wrap}>
      <NumberField label={label} unit={unit} value={text} onChangeText={setText} placeholder="0" />
      <View style={styles.row}>
        <Segmented options={UNITS} value={unit} onChange={setUnit} />
        {text ? (
          <Pressable accessibilityRole="button" onPress={clear} hitSlop={10}>
            <Text style={styles.clear}>Clear weight</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.note}>Shared across all tools. Not saved when the app closes.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clear: { ...typography.label, color: colors.accent },
  note: { ...typography.caption, color: colors.textSecondary },
});
