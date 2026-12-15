import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { WeightBar } from '@/components/formulary/WeightBar';
import { NavPressable } from '@/components/ui/NavPressable';
import { Screen } from '@/components/ui/Screen';
import { EMERGENCY, EMERGENCY_KIND_LABEL, taxonEntry, type EmergencyEntry } from '@/data/formularyStore';
import { colors, layout, radii, spacing, typography } from '@/theme';

/**
 * Emergency drugs, grouped by the animal in front of you -- the first thing
 * known in a crisis. Crash doses sit above euthanasia within each group.
 *
 * The weight is set here once and carried into every dose screen opened from
 * this list, so each dose already shows its calculated amount.
 */
export function EmergencyScreen() {
  const byTaxon = new Map<string, EmergencyEntry[]>();
  for (const e of EMERGENCY) {
    if (!byTaxon.has(e.taxon)) byTaxon.set(e.taxon, []);
    byTaxon.get(e.taxon)!.push(e);
  }

  return (
    <Screen title="Emergency">
      <WeightBar />
      {[...byTaxon.entries()].map(([taxonId, entries]) => {
        const taxon = taxonEntry(taxonId);
        if (!taxon) return null;
        return (
          <View key={taxonId} style={styles.group}>
            <Text style={styles.taxon} accessibilityRole="header">
              {taxon.icon}  {taxon.name}
            </Text>
            {entries.map((e) => (
              <NavPressable
                key={`${e.group}.${e.section}`}
                href={{ pathname: '/taxon/[taxon]/[section]', params: { taxon: taxonId, section: `${e.group}.${e.section}` } }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
                  <View style={[styles.kindDot, e.kind === 'crash' && styles.kindDotCrash]} aria-hidden />
                  <View style={styles.cardText}>
                    <Text style={[styles.kind, e.kind === 'crash' && styles.kindCrash]}>{EMERGENCY_KIND_LABEL[e.kind]}</Text>
                    <Text style={styles.cardTitle}>{e.title}</Text>
                  </View>
                  <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
              </NavPressable>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm, marginTop: spacing.md },
  taxon: { ...typography.heading, color: colors.textPrimary },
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
  kindDot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: colors.textSecondary },
  kindDotCrash: { backgroundColor: colors.accent },
  cardText: { flex: 1, gap: spacing.xxs },
  kind: { ...typography.caption, color: colors.textSecondary, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  kindCrash: { color: colors.accent },
  cardTitle: { ...typography.heading, color: colors.textPrimary },
});
