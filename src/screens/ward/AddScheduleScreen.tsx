import { Redirect, Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { NumberField } from '@/components/ui/NumberField';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { TextField } from '@/components/ui/TextField';
import { formatWeight, latestWeightGrams, medicationVolumeMl } from '@/features/ward/logic';
import { useWard } from '@/state/WardContext';
import { colors, radii, spacing, typography } from '@/theme';
import { FEED_ROUTES, type FeedRoute } from '@/types';
import { formatFigure, MIN_MEASURABLE_ML, parseNumber } from '@/utils/calculators';

const INTERVALS = [2, 3, 4, 6, 8, 12, 24].map((h) => ({ id: String(h), label: `q${h}h` }));
const FIRST_DUE = [
  { id: '0', label: 'Now' },
  { id: '30', label: 'In 30 min' },
  { id: '60', label: 'In 1 h' },
  { id: '120', label: 'In 2 h' },
] as const;
const FEED_ROUTE_LABEL: Record<FeedRoute, string> = { crop_gavage: 'Crop gavage', gavage: 'Gavage', assist_feed: 'Assist feed', dish: 'Dish' };
const FEED_ROUTE_OPTIONS = FEED_ROUTES.map((r) => ({ id: r, label: FEED_ROUTE_LABEL[r] }));
const AMOUNT_UNITS = [
  { id: 'mL', label: 'mL' },
  { id: 'g', label: 'g' },
] as const;
const VOLUME_MODE = [
  { id: 'calculate', label: 'Calculate from dose' },
  { id: 'direct', label: 'Enter volume' },
] as const;

export function AddScheduleScreen({ patientId, kind }: { patientId: string | undefined; kind: string | undefined }) {
  const router = useRouter();
  const ward = useWard();
  const patient = ward.patients.find((p) => p.id === patientId);

  const [intervalHours, setIntervalHours] = useState('8');
  const [firstDue, setFirstDue] = useState<(typeof FIRST_DUE)[number]['id']>('0');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  // feed
  const [diet, setDiet] = useState('');
  const [amount, setAmount] = useState('');
  const [amountUnit, setAmountUnit] = useState<'mL' | 'g'>('mL');
  const [route, setRoute] = useState<FeedRoute>('assist_feed');
  const [kcal, setKcal] = useState('');

  // medication
  const [drug, setDrug] = useState('');
  const [medRoute, setMedRoute] = useState('');
  const [mode, setMode] = useState<'calculate' | 'direct'>('calculate');
  const [dose, setDose] = useState('');
  const [conc, setConc] = useState('');
  const [volume, setVolume] = useState('');

  if (!ward.hydrated) return null;
  if (!patient || patient.dischargedAt || (kind !== 'feed' && kind !== 'medication')) return <Redirect href="/icu" />;

  const weightG = latestWeightGrams(patient);
  const isFeed = kind === 'feed';
  const startsAt = () => new Date(Date.now() + Number(firstDue) * 60_000).toISOString();

  const amt = parseNumber(amount);
  const calcVolume = mode === 'calculate' && weightG !== undefined ? medicationVolumeMl(parseNumber(dose) ?? NaN, weightG, parseNumber(conc) ?? NaN) : undefined;
  const directVolume = parseNumber(volume);
  const medVolume = mode === 'calculate' ? calcVolume : directVolume !== undefined && directVolume > 0 ? directVolume : undefined;

  const feedErrors = {
    diet: !diet.trim() ? 'Enter the diet.' : undefined,
    amount: amt === undefined || amt <= 0 ? 'Enter the amount per feed.' : undefined,
  };
  const medErrors = {
    drug: !drug.trim() ? 'Enter the drug.' : undefined,
    route: !medRoute.trim() ? 'Enter the route.' : undefined,
    volume:
      mode === 'calculate' && weightG === undefined
        ? 'Record a weight for this patient first, or enter the volume directly.'
        : medVolume === undefined
          ? mode === 'calculate'
            ? 'Enter the dose rate and concentration.'
            : 'Enter the volume per dose.'
          : undefined,
  };
  const errors = isFeed ? feedErrors : medErrors;
  const valid = Object.values(errors).every((e) => !e);

  const save = async () => {
    setTried(true);
    if (!valid || saving) return;
    setSaving(true);
    const common = { patientId: patient.id, intervalHours: Number(intervalHours), startsAt: startsAt() };
    if (isFeed) {
      const k = parseNumber(kcal);
      await ward.addSchedule({
        ...common,
        kind: 'feed',
        dietType: diet.trim(),
        amount: { value: amt!, unit: amountUnit },
        route,
        ...(k !== undefined && k > 0 ? { caloricTargetKcalPerDay: k } : {}),
      });
    } else {
      // Stored EXACTLY. Rounding here would change a small patient's dose:
      // 0.0056 mL stored as 0.006 is 7% more drug. Formatting happens only at
      // display time.
      const vol = medVolume!;
      await ward.addSchedule({
        ...common,
        kind: 'medication',
        agentName: drug.trim(),
        route: medRoute.trim(),
        volumeMl: vol,
        ...(mode === 'calculate'
          ? { basis: { doseMgPerKg: parseNumber(dose)!, concentrationMgPerMl: parseNumber(conc)!, weightGramsAtCalculation: weightG! } }
          : {}),
      });
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: isFeed ? 'Add feed' : 'Add medication' }} />
      <Screen insetTop={false} subtitle={`${patient.caseId} · ${patient.taxonName} · ${formatWeight(weightG)}`}>
        {isFeed ? (
          <>
            <TextField label="Diet" value={diet} onChangeText={setDiet} placeholder="e.g. Critical care formula" error={tried ? feedErrors.diet : undefined} />
            <NumberField label="Amount per feed" unit={amountUnit} value={amount} onChangeText={setAmount} />
            <Segmented options={AMOUNT_UNITS} value={amountUnit} onChange={setAmountUnit} />
            {tried && feedErrors.amount ? <Text style={styles.error}>{feedErrors.amount}</Text> : null}
            <Segmented label="Route" options={FEED_ROUTE_OPTIONS} value={route} onChange={setRoute} />
            <NumberField label="Caloric target, optional" unit="kcal/day" value={kcal} onChangeText={setKcal} />
          </>
        ) : (
          <>
            <TextField label="Drug" value={drug} onChangeText={setDrug} autoCapitalize="words" error={tried ? medErrors.drug : undefined} />
            <TextField label="Route" value={medRoute} onChangeText={setMedRoute} autoCapitalize="characters" placeholder="e.g. PO, SC, IM" error={tried ? medErrors.route : undefined} />
            <Segmented label="Volume" options={VOLUME_MODE} value={mode} onChange={setMode} />
            {mode === 'calculate' ? (
              <>
                <NumberField label="Dose rate" unit="mg/kg" value={dose} onChangeText={setDose} />
                <NumberField label="Concentration" unit="mg/mL" value={conc} onChangeText={setConc} />
                <View style={styles.calc}>
                  <Text style={styles.calcLabel}>Volume per dose for {formatWeight(weightG)}</Text>
                  <Text style={styles.calcFigure}>{calcVolume !== undefined ? `${formatFigure(calcVolume)} mL` : '-'}</Text>
                  {calcVolume !== undefined && calcVolume < MIN_MEASURABLE_ML ? (
                    <Text style={styles.error}>Below what a 1 mL syringe measures reliably. Dilute the drug and recalculate.</Text>
                  ) : null}
                </View>
              </>
            ) : (
              <NumberField label="Volume per dose" unit="mL" value={volume} onChangeText={setVolume} hint="Not linked to a weight: a later weight change will not flag this volume." />
            )}
            {tried && medErrors.volume ? <Text style={styles.error}>{medErrors.volume}</Text> : null}
          </>
        )}

        <Segmented label="Interval" options={INTERVALS} value={intervalHours} onChange={setIntervalHours} />
        <Segmented label="First due" options={FIRST_DUE} value={firstDue} onChange={setFirstDue} />
        <Button label={isFeed ? 'Schedule feed' : 'Schedule medication'} onPress={save} loading={saving} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  error: { ...typography.caption, color: colors.accent },
  calc: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  calcLabel: { ...typography.caption, color: colors.textSecondary },
  calcFigure: { ...typography.figure, color: colors.accent },
});
