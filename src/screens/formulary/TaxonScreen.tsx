import { Ionicons } from '@expo/vector-icons';
import { Redirect, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { WeightBar } from '@/components/formulary/WeightBar';
import { NavPressable } from '@/components/ui/NavPressable';
import { Screen } from '@/components/ui/Screen';
import { loadTaxon, taxonEntry } from '@/data/formularyStore';
import { hasNormals } from '@/data/normals';
import { colors, layout, radii, spacing, typography } from '@/theme';

/** One species: its topics, grouped by category, as stacked cards. */
export function TaxonScreen({ taxonId }: { taxonId: string | undefined }) {
  const entry = taxonEntry(taxonId);
  const formulary = loadTaxon(taxonId);

  // An unknown id (stale link, bad URL) goes home rather than rendering empty.
  if (!entry || !formulary) return <Redirect href="/" />;

  return (
    <>
      <Stack.Screen options={{ title: entry.name }} />
      <Screen insetTop={false}>
        <View style={styles.weight}>
          <WeightBar />
        </View>
        {hasNormals(entry.id) ? (
          <NavPressable
            href={{ pathname: '/taxon/[taxon]/normals', params: { taxon: entry.id } }}
            style={({ pressed }) => [styles.normals, pressed && styles.cardPressed]}>
            <Ionicons aria-hidden name="heart-outline" size={22} color={colors.accent} />
            <View style={styles.normalsText}>
              <Text style={styles.cardTitle}>Normal values</Text>
              <Text style={styles.normalsSub}>Heart rate, breathing, temperature</Text>
            </View>
            <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
          </NavPressable>
        ) : null}
        {formulary.groups.map((g, gi) => (
          <View key={`${g.category}-${gi}`} style={styles.group}>
            <Text style={styles.groupTitle} accessibilityRole="header">
              {g.icon ? `${g.icon}  ` : ''}
              {g.label}
            </Text>
            {g.sections.map((s, si) => (
              <NavPressable
                key={si}
                href={{ pathname: '/taxon/[taxon]/[section]', params: { taxon: entry.id, section: `${gi}.${si}` } }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
                  <Text style={styles.cardTitle}>{s.title}</Text>
                  <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
              </NavPressable>
            ))}
          </View>
        ))}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  weight: { paddingTop: spacing.sm },
  normals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  normalsText: { flex: 1, gap: 2 },
  normalsSub: { ...typography.caption, color: colors.textSecondary },
  group: { gap: spacing.sm, marginTop: spacing.md },
  groupTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  cardPressed: { backgroundColor: colors.surfaceRaised },
  cardTitle: { ...typography.heading, color: colors.textPrimary, flex: 1 },
});
