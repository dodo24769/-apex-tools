import { Redirect, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { NavPressable } from '@/components/ui/NavPressable';
import { NumberField } from '@/components/ui/NumberField';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { DuePill } from '@/components/ward/StatusPill';
import { formatWeight, formatWhen, latestWeightGrams, scheduleStatus, STATE_RANK, volumeNeedsRecheck } from '@/features/ward/logic';
import { useNow, useWard } from '@/state/WardContext';
import { colors, layout, radii, spacing, typography } from '@/theme';
import type { MedicationSchedule, PatientStatus, Schedule, WeightUnit } from '@/types';
import { formatFigure, GRAMS_PER, parseNumber } from '@/utils/calculators';

const STATUSES = [
  { id: 'critical', label: 'Critical' },
  { id: 'holding', label: 'Holding' },
  { id: 'stable', label: 'Stable' },
] as const satisfies readonly { id: PatientStatus; label: string }[];
const UNITS = [
  { id: 'g', label: 'g' },
  { id: 'kg', label: 'kg' },
] as const satisfies readonly { id: WeightUnit; label: string }[];

export function PatientScreen({ patientId }: { patientId: string | undefined }) {
  const ward = useWard();
  const now = useNow();
  const [weight, setWeight] = useState('');
  const [unit, setUnit] = useState<WeightUnit>('g');
  const [confirmDischarge, setConfirmDischarge] = useState(false);

  const patient = ward.patients.find((p) => p.id === patientId);
  if (!ward.hydrated) return null;
  if (!patient) return <Redirect href="/icu" />;

  const current = latestWeightGrams(patient);
  const history = [...patient.weights].sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
  const mine = ward.schedules
    .filter((s) => s.patientId === patient.id)
    .map((s) => ({ s, st: scheduleStatus(s, ward.log, now) }))
    .sort((a, b) => STATE_RANK[a.st.state] - STATE_RANK[b.st.state]);

  const w = parseNumber(weight);
  const recordWeight = () => {
    if (w === undefined || w <= 0) return;
    ward.addWeight(patient.id, w * GRAMS_PER[unit]);
    setWeight('');
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: patient.caseId }} />
      <Screen insetTop={false} title={patient.taxonName} subtitle={`${patient.housing || 'No housing recorded'} · admitted ${formatWhen(patient.admittedAt)}`}>
        {patient.dischargedAt ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>Discharged {formatWhen(patient.dischargedAt)}. Schedules are stopped.</Text>
          </View>
        ) : null}

        <Segmented label="Status" options={STATUSES} value={patient.status} onChange={(s) => ward.setStatus(patient.id, s)} />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Weight</Text>
          <Text style={styles.bigFigure}>{formatWeight(current)}</Text>
          {history.slice(0, 5).map((e, i) => {
            const prev = history[i + 1];
            const delta = prev ? ((e.grams - prev.grams) / prev.grams) * 100 : undefined;
            return (
              <View key={e.recordedAt + i} style={styles.weightRow}>
                <Text style={styles.meta}>{formatWhen(e.recordedAt)}</Text>
                <Text style={styles.weightValue}>
                  {formatWeight(e.grams)}
                  {delta !== undefined ? <Text style={styles.meta}>  {delta >= 0 ? '+' : ''}{delta.toFixed(1)}%</Text> : null}
                </Text>
              </View>
            );
          })}
          {!patient.dischargedAt ? (
            <>
              <NumberField label="Record new weight" unit={unit} value={weight} onChangeText={setWeight} />
              <Segmented options={UNITS} value={unit} onChange={setUnit} />
              <Button label="Save weight" variant="secondary" onPress={recordWeight} disabled={w === undefined || w <= 0} />
            </>
          ) : null}
        </View>

        {!patient.dischargedAt ? (
          <View style={styles.addRow}>
            <NavPressable href={{ pathname: '/ward/[patient]/add', params: { patient: patient.id, kind: 'feed' } }} style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}>
              <Text style={styles.addText}>Add feed</Text>
            </NavPressable>
            <NavPressable href={{ pathname: '/ward/[patient]/add', params: { patient: patient.id, kind: 'medication' } }} style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}>
              <Text style={styles.addText}>Add medication</Text>
            </NavPressable>
          </View>
        ) : null}

        {mine.length === 0 ? <Text style={styles.meta}>No feeds or medications scheduled.</Text> : null}

        {mine.map(({ s, st }) => (
          <ScheduleCard key={s.id} schedule={s} state={st.state} next={st.nextDueAt} last={st.lastAdministeredAt} recheck={s.kind === 'medication' && volumeNeedsRecheck(s as MedicationSchedule, patient)} />
        ))}

        {!patient.dischargedAt ? (
          confirmDischarge ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Discharge {patient.caseId}?</Text>
              <Text style={styles.meta}>All schedules and reminders for this patient stop. The log is kept.</Text>
              <Button label="Discharge" onPress={() => ward.discharge(patient.id)} />
              <Button label="Cancel" variant="secondary" onPress={() => setConfirmDischarge(false)} />
            </View>
          ) : (
            <Button label="Discharge patient" variant="secondary" onPress={() => setConfirmDischarge(true)} />
          )
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function ScheduleCard({
  schedule,
  state,
  next,
  last,
  recheck,
}: {
  schedule: Schedule;
  state: ReturnType<typeof scheduleStatus>['state'];
  next?: string;
  last?: string;
  recheck: boolean;
}) {
  const ward = useWard();
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const ended = state === 'ended';

  const title = schedule.kind === 'feed' ? schedule.dietType : schedule.agentName;
  const detail =
    schedule.kind === 'feed'
      ? `${schedule.amount.value} ${schedule.amount.unit} · ${schedule.route.replace(/_/g, ' ')} · every ${schedule.intervalHours} h`
      : `${formatFigure(schedule.volumeMl)} mL · ${schedule.route} · every ${schedule.intervalHours} h`;

  const act = async (outcome: 'given' | 'refused' | 'skipped') => {
    setBusy(true);
    try {
      await ward.record(schedule.id, outcome);
    } finally {
      setBusy(false);
      setMore(false);
    }
  };

  return (
    <View style={[styles.card, state === 'overdue' && styles.cardOverdue]}>
      <View style={styles.schedTop}>
        <View style={styles.flex}>
          <Text style={styles.kind}>{schedule.kind === 'feed' ? 'Feed' : 'Medication'}</Text>
          <Text style={styles.cardTitle}>{title}</Text>
        </View>
        <DuePill state={state} />
      </View>
      <Text style={styles.detail}>{detail}</Text>
      {recheck ? (
        <View style={styles.recheck} accessibilityRole="alert">
          <Text style={styles.recheckText}>Weight has changed since this volume was calculated. Recheck the dose before giving.</Text>
        </View>
      ) : null}
      {schedule.kind === 'medication' && !schedule.basis ? (
        <Text style={styles.meta}>Volume entered directly, not linked to a weight, so changes are not tracked.</Text>
      ) : null}
      <Text style={styles.meta}>
        {ended ? 'Stopped' : `Next ${formatWhen(next)}`} · Last {formatWhen(last)}
      </Text>
      {!ended ? (
        <>
          <Button label={schedule.kind === 'feed' ? 'Mark fed' : 'Mark administered'} onPress={() => act('given')} loading={busy} />
          {more ? (
            <View style={styles.moreRow}>
              <Button label="Refused" variant="secondary" onPress={() => act('refused')} disabled={busy} />
              <Button label="Skipped" variant="secondary" onPress={() => act('skipped')} disabled={busy} />
              <Button label="Stop schedule" variant="secondary" onPress={() => ward.stopSchedule(schedule.id)} disabled={busy} />
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setMore(true)} hitSlop={8} style={styles.moreLink}>
              <Text style={styles.moreText}>Refused, skipped or stop…</Text>
            </Pressable>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  banner: { borderLeftColor: colors.textSecondary, borderLeftWidth: 3, paddingLeft: spacing.md },
  bannerText: { ...typography.body, color: colors.textPrimary },
  card: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  cardOverdue: { borderColor: colors.accent, borderWidth: 1 },
  cardTitle: { ...typography.heading, color: colors.textPrimary },
  bigFigure: { ...typography.figure, color: colors.textPrimary },
  weightRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weightValue: { ...typography.body, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  meta: { ...typography.caption, color: colors.textSecondary },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  addBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderColor: colors.accent,
    borderWidth: 1,
  },
  addBtnPressed: { backgroundColor: colors.surfaceRaised },
  addText: { ...typography.heading, color: colors.accent },
  schedTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kind: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '700' },
  detail: { ...typography.body, color: colors.textPrimary },
  recheck: { borderLeftColor: colors.accent, borderLeftWidth: 3, paddingLeft: spacing.md },
  recheckText: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  moreRow: { gap: spacing.sm },
  moreLink: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  moreText: { ...typography.label, color: colors.textSecondary },
});
