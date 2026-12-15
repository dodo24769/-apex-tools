import { Redirect, Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AgentCard } from '@/components/formulary/SectionContent';
import { WeightBar } from '@/components/formulary/WeightBar';
import { agentAcrossTaxa, agentEntry } from '@/data/formularyStore';
import { colors, layout, spacing, typography } from '@/theme';
import { splitAgentName } from '@/utils/calculators';

/** One drug, every species it is recorded in, side by side. */
export function AgentScreen({ agentKey }: { agentKey: string | undefined }) {
  const entry = agentEntry(agentKey);
  const appearances = useMemo(() => (entry ? agentAcrossTaxa(entry.key) : []), [entry]);

  if (!entry) return <Redirect href="/formulary" />;

  const { base } = splitAgentName(entry.name);

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: base }} />
      <SafeAreaView style={styles.fill} edges={['left', 'right']}>
        <FlatList
          data={appearances}
          keyExtractor={(a, i) => `${a.taxon.id}-${i}`}
          contentContainerStyle={styles.list}
          initialNumToRender={4}
          ListHeaderComponent={
            <View style={styles.header}>
              <WeightBar />
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.block}>
              <Text style={styles.taxon} accessibilityRole="header">
                {item.taxon.icon} {item.taxon.name}
              </Text>
              <Text style={styles.section}>{item.sectionTitle}</Text>
              <AgentCard agent={item.agent} taxonId={item.taxon.id} citations={item.formulary.citations} />
            </View>
          )}
        />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  list: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { paddingTop: spacing.sm },
  block: { gap: spacing.xs },
  taxon: { ...typography.heading, color: colors.textPrimary },
  section: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
});
