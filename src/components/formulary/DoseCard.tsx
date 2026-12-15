import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePatientWeight } from '@/state/PatientWeightContext';
import { colors, radii, spacing, typography } from '@/theme';
import type { FormularyDose } from '@/types';
import { doseAmounts, formatFigure, knownDoseError, toGrams, type DoseAmount } from '@/utils/calculators';

import { CitationSheet } from './CitationSheet';
import { DrawUpPanel } from './DrawUpPanel';

function amountText(a: DoseAmount) {
  const range = a.hi != null ? `${formatFigure(a.lo)}–${formatFigure(a.hi)}` : formatFigure(a.lo);
  return `${a.qualifier ? `${a.qualifier} ` : ''}${range} ${a.unit}`;
}

/**
 * One dose. The text as written always shows first -- a calculated figure is
 * an aid to reading it, never a replacement for it.
 */
export function DoseCard({
  dose,
  agentKey,
  agentName,
  taxonId,
  citations,
}: {
  dose: FormularyDose;
  agentKey: string;
  /** Used to tell a single drug from a multi-drug entry. */
  agentName?: string;
  taxonId: string;
  citations: Record<string, string>;
}) {
  const { weight } = usePatientWeight();
  const [refsOpen, setRefsOpen] = useState(false);

  const error = knownDoseError(dose, agentKey, taxonId);
  const kg = weight ? toGrams(weight) / 1000 : undefined;
  // A dose known to be wrong as published is never calculated.
  const amounts = error ? [] : doseAmounts(dose, kg);
  // Whether this dose is per-weight at all, independent of a weight being set.
  const perWeight = !error && doseAmounts(dose, 1).length > 0;
  // Several figures are one mixture only when each is labelled as a drug
  // ("K", "Me"). "or", "then" and "followed by" are alternatives or steps, and
  // unlabelled figures are often induction vs maintenance: telling the user to
  // give every one of those would be wrong.
  const CONNECTOR = /^(or|then|and|followed by)$/i;
  const combination = amounts.length > 1 && amounts.every((a) => a.label && !CONNECTOR.test(a.label));
  const severalFigures = amounts.length > 1 && !combination;
  const capped = amounts.some((a) => a.capped);
  const courseLimit = dose.cap?.kind === 'cumulative';

  const rows: { label: string; value: string }[] = [];
  if (dose.species) rows.push({ label: 'Species', value: dose.species });
  if (dose.routes?.length) rows.push({ label: 'Route', value: dose.routes.join(', ') });
  if (dose.frequency) rows.push({ label: 'Frequency', value: dose.frequency });
  if (dose.duration) rows.push({ label: 'Duration', value: dose.duration });
  if (dose.notes) rows.push({ label: 'Notes', value: dose.notes });

  return (
    <View style={styles.card}>
      {dose.role || dose.pkBacked || dose.once ? (
        <View style={styles.badges}>
          {dose.role ? <Badge text={dose.role === 'cri' ? 'CRI rate' : 'Loading dose'} strong /> : null}
          {dose.once ? <Badge text="Single dose" /> : null}
          {dose.pkBacked ? <Badge text="PK/PD data" /> : null}
        </View>
      ) : null}

      <Text style={styles.doseText} selectable>
        {dose.text}
      </Text>

      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <Text style={styles.errorTitle}>Likely an error in the original text, not calculated</Text>
          <Text style={styles.errorBody}>{error.why}</Text>
          <Text style={styles.errorUse}>{error.use}</Text>
        </View>
      ) : null}

      {/* Every dose has the same place for its calculated amount, so the eye
          always knows where to look, and an empty slot says why it is empty. */}
      <View style={[styles.calc, amounts.length > 0 && weight ? styles.calcReady : null]}>
        <Text style={styles.calcHeading}>Calculated dose</Text>
        {amounts.length > 0 && weight ? (
          <View accessibilityLabel={`For ${formatFigure(weight.value)} ${weight.unit}: ${amounts.map(amountText).join(', ')}`}>
            {amounts.map((a, i) => (
              <Text key={i} style={styles.calcFigure}>
                {a.label ? <Text style={styles.calcLabel}>{a.label}  </Text> : null}
                {amountText(a)}
              </Text>
            ))}
            <Text style={styles.calcFor}>
              for {formatFigure(weight.value)} {weight.unit}
              {combination ? ' · give every component' : ''}
              {severalFigures ? ' · separate figures: read the dose above for when each applies' : ''}
            </Text>
            {capped ? <Text style={styles.calcNote}>Held at the stated per-dose maximum for this weight.</Text> : null}
            {/* One product strength belongs to one drug. A mixture of several
                drugs, or a multi-drug entry, has no single strength to apply. */}
            {!combination && !/\s\+\s|\//.test(agentName ?? '') ? <DrawUpPanel agentKey={agentKey} amounts={amounts} /> : null}
          </View>
        ) : (
          <Text style={styles.calcEmpty}>
            {error
              ? 'Not calculated: see the warning above.'
              : dose.rateUnresolved
                ? 'Not calculated: an infusion rate. Use the CRI tool in Tools.'
                : perWeight
                ? 'Enter the patient weight at the top to calculate.'
                : 'Not a per-weight dose. Give as written.'}
          </Text>
        )}
      </View>

      {courseLimit && dose.cap ? (
        <Text style={styles.courseLimit}>
          Course limit: {formatFigure(dose.cap.lo)}
          {dose.cap.hi != null ? `–${formatFigure(dose.cap.hi)}` : ''} {dose.cap.unit} in total, not per dose.
        </Text>
      ) : null}

      {rows.map((r) => (
        <View key={r.label} style={styles.row}>
          <Text style={styles.rowLabel}>{r.label}</Text>
          <Text style={styles.rowValue} selectable>
            {r.value}
          </Text>
        </View>
      ))}

      {dose.refs?.length ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRefsOpen(true)}
            style={styles.refsButton}
            hitSlop={8}>
            <Text style={styles.refsText}>
              {dose.refs.length === 1 ? '1 study reference' : `${dose.refs.length} study references`}
            </Text>
          </Pressable>
          {/* Mounted only while open: a section can hold hundreds of doses,
              and a closed Modal per dose is hundreds of idle native views. */}
          {refsOpen ? (
            <CitationSheet visible onClose={() => setRefsOpen(false)} refs={dose.refs} citations={citations} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function Badge({ text, strong }: { text: string; strong?: boolean }) {
  return (
    <View style={[styles.badge, strong && styles.badgeStrong]}>
      <Text style={[styles.badgeText, strong && styles.badgeTextStrong]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
    borderColor: colors.border,
    borderWidth: 1,
  },
  badgeStrong: { backgroundColor: colors.accent, borderColor: colors.accent },
  badgeText: { ...typography.caption, color: colors.textSecondary },
  badgeTextStrong: { color: colors.onAccent, fontWeight: '700' },
  doseText: { ...typography.heading, color: colors.textPrimary },
  error: { borderLeftColor: colors.accent, borderLeftWidth: 3, paddingLeft: spacing.md, gap: spacing.xs },
  errorTitle: { ...typography.label, color: colors.accent },
  errorBody: { ...typography.body, color: colors.textPrimary },
  errorUse: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  calc: {
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radii.sm,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.background,
  },
  calcReady: { borderColor: colors.accent },
  calcHeading: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '700' },
  calcEmpty: { ...typography.body, color: colors.textSecondary },
  calcFigure: { ...typography.figure, color: colors.accent },
  calcLabel: { ...typography.label, color: colors.textSecondary },
  calcFor: { ...typography.caption, color: colors.textSecondary },
  calcNote: { ...typography.caption, color: colors.textPrimary },
  courseLimit: { ...typography.caption, color: colors.textPrimary },
  row: { gap: spacing.xxs },
  rowLabel: { ...typography.caption, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary },
  refsButton: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  refsText: { ...typography.label, color: colors.accent },
});
