import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { NavPressable } from '@/components/ui/NavPressable';
import { WeightBar } from '@/components/formulary/WeightBar';
import { Screen } from '@/components/ui/Screen';
import { TAXA } from '@/data/formularyStore';
import { colors, radii, spacing, typography } from '@/theme';
import type { TaxonSection } from '@/types';

const SHELVES: { id: TaxonSection; title: string }[] = [
  { id: 'exotics', title: 'Exotic pets' },
  { id: 'zoo', title: 'Zoo & wildlife' },
];

/**
 * Species tiles: the animal group's name and icon, and nothing else. No table
 * counts, dose counts or subtitles -- the tile type has nowhere to put them.
 * The order is the formulary's encounter order: the animals a clinician meets
 * most often come first.
 */
export function SpeciesScreen() {
  return (
    <Screen>
      <View style={styles.topBar}>
        <Text style={styles.title} accessibilityRole="header">
          Species
        </Text>
        <NavPressable
          href="/account"
          accessibilityLabel="Account"
          style={({ pressed }) => [styles.account, pressed && styles.accountPressed]}>
          <Ionicons aria-hidden name="person-circle-outline" size={30} color={colors.textPrimary} />
        </NavPressable>
      </View>
      {/* Set once here; every dose in every species calculates from it. */}
      <WeightBar />
      {SHELVES.map((shelf) => (
        <View key={shelf.id} style={styles.shelf}>
          <Text style={styles.shelfTitle} accessibilityRole="header">
            {shelf.title}
          </Text>
          <View style={styles.tiles}>
            {TAXA.filter((t) => t.section === shelf.id).map((t) => (
              <NavPressable
                key={t.id}
                href={{ pathname: '/taxon/[taxon]', params: { taxon: t.id } }}
                accessibilityLabel={t.name}
                style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
                  <Text style={styles.icon} aria-hidden>
                    {t.icon}
                  </Text>
                  <Text style={styles.name} numberOfLines={3}>
                    {t.name}
                  </Text>
              </NavPressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingTop: spacing.md },
  account: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  accountPressed: { backgroundColor: colors.surfaceRaised },
  title: { ...typography.display, color: colors.textPrimary },
  shelf: { gap: spacing.sm, marginTop: spacing.md },
  shelfTitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    // Two per row on a phone, wrapping naturally wider; never a scrolling grid.
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 96,
    padding: spacing.md,
    gap: spacing.sm,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
  },
  tilePressed: { backgroundColor: colors.surfaceRaised },
  icon: { fontSize: 28, lineHeight: 34 },
  name: { ...typography.heading, color: colors.textPrimary },
});
