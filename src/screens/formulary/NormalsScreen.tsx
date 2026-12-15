import { Ionicons } from '@expo/vector-icons';
import { Redirect, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { NavPressable } from '@/components/ui/NavPressable';
import { Screen } from '@/components/ui/Screen';
import { loadTaxon, taxonEntry } from '@/data/formularyStore';
import { NORMALS, type NormalContext, type NormalRow } from '@/data/normals';
import { colors, layout, radii, spacing, typography } from '@/theme';

/** Reference tables already in this species' formulary that belong with normal values. */
const REFERENCE_TABLE = /physiolog|biolog|hematolog|haematolog|biochem|urinalysis|electrocardiograph|echocardiograph|ecg|respiratory rate|reference value/i;

const CONTEXT_LABEL: Record<NormalContext, string> = {
  awake: 'Awake',
  anaesthetised: 'Under anaesthesia',
  handled: 'During handling',
  'domestic guide': 'Domestic relative, as a guide',
  'mean of a study': 'Study mean',
};

export function NormalsScreen({ taxonId }: { taxonId: string | undefined }) {
  const entry = taxonEntry(taxonId);
  const formulary = loadTaxon(taxonId);
  const group = taxonId ? NORMALS[taxonId] : undefined;
  if (!entry || !formulary || !group) return <Redirect href="/" />;

  const tables: { title: string; address: string }[] = [];
  formulary.groups.forEach((g, gi) =>
    g.sections.forEach((s, si) => {
      if (s.kind === 'reference' && REFERENCE_TABLE.test(s.title)) tables.push({ title: s.title, address: `${gi}.${si}` });
    }),
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Normal values' }} />
      <Screen insetTop={false} title={entry.name} subtitle="Heart rate, breathing and body temperature">
        {group.caveat ? (
          <View style={styles.caveat}>
            <Ionicons aria-hidden name="information-circle-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.caveatText}>{group.caveat}</Text>
          </View>
        ) : null}

        {group.rows.map((r, i) => (
          <NormalCard key={`${r.species}-${i}`} row={r} />
        ))}

        {tables.length ? (
          <View style={styles.more}>
            <Text style={styles.moreTitle} accessibilityRole="header">
              Full reference tables
            </Text>
            {tables.map((t) => (
              <NavPressable
                key={t.address}
                href={{ pathname: '/taxon/[taxon]/[section]', params: { taxon: entry.id, section: t.address } }}
                style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}>
                <Text style={styles.linkText}>{t.title}</Text>
                <Ionicons aria-hidden name="chevron-forward" size={18} color={colors.textSecondary} />
              </NavPressable>
            ))}
          </View>
        ) : null}

        <Text style={styles.footer}>
          Ranges from published references. They vary with age, sex, season, restraint and, in ectotherms, temperature. Judge an animal against its own baseline where one is known.
        </Text>
      </Screen>
    </>
  );
}

function NormalCard({ row }: { row: NormalRow }) {
  const values = [
    { icon: 'heart-outline' as const, label: 'Heart rate', value: row.heartRate, unit: 'bpm' },
    { icon: 'pulse-outline' as const, label: 'Respiratory rate', value: row.respiratoryRate, unit: row.respiratoryRate?.includes('per') ? '' : 'breaths/min' },
    { icon: 'thermometer-outline' as const, label: 'Body temperature', value: row.temperature, unit: '°C' },
  ].filter((v) => v.value);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.species} accessibilityRole="header">
          {row.species}
        </Text>
        <View style={[styles.pill, row.context === 'awake' ? null : styles.pillMuted]}>
          <Text style={styles.pillText}>{CONTEXT_LABEL[row.context]}</Text>
        </View>
      </View>
      {values.map((v) => (
        <View key={v.label} style={styles.valueRow}>
          <Ionicons aria-hidden name={v.icon} size={20} color={colors.accent} />
          <Text style={styles.valueLabel}>{v.label}</Text>
          <Text style={styles.value} selectable>
            {v.value}
            {v.unit ? <Text style={styles.unit}> {v.unit}</Text> : null}
          </Text>
        </View>
      ))}
      {row.note ? <Text style={styles.note}>{row.note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caveat: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface },
  caveatText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  card: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  species: { ...typography.heading, color: colors.textPrimary, flexShrink: 1 },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.pill, backgroundColor: colors.surfaceRaised },
  pillMuted: { backgroundColor: 'transparent', borderColor: colors.border, borderWidth: 1 },
  pillText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  valueLabel: { ...typography.body, color: colors.textSecondary, flex: 1 },
  value: { ...typography.heading, color: colors.textPrimary, textAlign: 'right', flexShrink: 1 },
  unit: { ...typography.caption, color: colors.textSecondary },
  note: { ...typography.caption, color: colors.textSecondary },
  more: { gap: spacing.sm, marginTop: spacing.md },
  moreTitle: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: '700' },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: layout.cardPadding,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
  },
  linkPressed: { backgroundColor: colors.surfaceRaised },
  linkText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  footer: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.md },
});
