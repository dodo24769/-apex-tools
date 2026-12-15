import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { NumberField } from '@/components/ui/NumberField';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { TextField } from '@/components/ui/TextField';
import { useWard } from '@/state/WardContext';
import { colors, typography } from '@/theme';
import type { PatientStatus, WeightUnit } from '@/types';
import { GRAMS_PER, parseNumber } from '@/utils/calculators';

const STATUSES = [
  { id: 'critical', label: 'Critical' },
  { id: 'holding', label: 'Holding' },
  { id: 'stable', label: 'Stable' },
] as const satisfies readonly { id: PatientStatus; label: string }[];
const UNITS = [
  { id: 'g', label: 'g' },
  { id: 'kg', label: 'kg' },
] as const satisfies readonly { id: WeightUnit; label: string }[];

export function AdmitPatientScreen() {
  const router = useRouter();
  const { addPatient } = useWard();
  const [caseId, setCaseId] = useState('');
  const [taxon, setTaxon] = useState('');
  const [housing, setHousing] = useState('');
  const [weight, setWeight] = useState('');
  const [unit, setUnit] = useState<WeightUnit>('g');
  const [status, setStatus] = useState<PatientStatus>('stable');
  const [tried, setTried] = useState(false);

  const w = parseNumber(weight);
  const errors = {
    caseId: !caseId.trim() ? 'Enter the case or intake number.' : undefined,
    taxon: !taxon.trim() ? 'Enter the species.' : undefined,
    weight: weight.trim() && (w === undefined || w <= 0) ? 'Enter a weight above zero, or leave it blank.' : undefined,
  };
  const valid = !errors.caseId && !errors.taxon && !errors.weight;

  const save = () => {
    setTried(true);
    if (!valid) return;
    const id = addPatient({
      caseId: caseId.trim(),
      taxonName: taxon.trim(),
      housing: housing.trim(),
      status,
      weightGrams: w !== undefined && w > 0 ? w * GRAMS_PER[unit] : undefined,
    });
    router.replace({ pathname: '/ward/[patient]', params: { patient: id } });
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen insetTop={false}>
        <TextField label="Case / intake number" value={caseId} onChangeText={setCaseId} autoCapitalize="characters" autoCorrect={false} error={tried ? errors.caseId : undefined} />
        <TextField label="Species" value={taxon} onChangeText={setTaxon} autoCapitalize="sentences" placeholder="e.g. Tawny owl (juvenile)" error={tried ? errors.taxon : undefined} />
        <TextField label="Housing / cage" value={housing} onChangeText={setHousing} placeholder="e.g. Bay 3, incubator 2" />
        <NumberField label="Admission weight" unit={unit} value={weight} onChangeText={setWeight} hint="Optional now; needed before any dose can be calculated." />
        <Segmented options={UNITS} value={unit} onChange={setUnit} />
        {tried && errors.weight ? <Text style={styles.error}>{errors.weight}</Text> : null}
        <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        <Button label="Admit" onPress={save} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  error: { ...typography.caption, color: colors.accent },
});
