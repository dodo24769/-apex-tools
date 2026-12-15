import { Redirect, Stack } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SectionContent } from '@/components/formulary/SectionContent';
import { WeightBar } from '@/components/formulary/WeightBar';
import { loadTaxon, sectionAt, taxonEntry } from '@/data/formularyStore';
import { colors, spacing, typography } from '@/theme';

export function SectionScreen({ taxonId, address }: { taxonId: string | undefined; address: string | undefined }) {
  const entry = taxonEntry(taxonId);
  const formulary = loadTaxon(taxonId);
  const found = formulary ? sectionAt(formulary, address) : undefined;

  if (!entry || !formulary) return <Redirect href="/" />;
  if (!found) return <Redirect href={{ pathname: '/taxon/[taxon]', params: { taxon: entry.id } }} />;

  const { section } = found;

  const header = (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {section.title}
      </Text>
      {section.kind === 'drugs' ? <WeightBar /> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: entry.name }} />
      <SafeAreaView style={styles.fill} edges={['left', 'right']}>
        <SectionContent section={section} taxonId={entry.id} citations={formulary.citations} header={header} />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  header: { gap: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  title: { ...typography.title, color: colors.textPrimary },
});
