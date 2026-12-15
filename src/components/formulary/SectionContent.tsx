import { useState, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout, radii, spacing, typography } from '@/theme';
import type { FormularyAgent, FormularySection } from '@/types';
import { splitAgentName } from '@/utils/calculators';

import { CitationSheet } from './CitationSheet';
import { DoseCard } from './DoseCard';

/**
 * Any section of a species' formulary, as stacked cards.
 *
 *  - drugs      one card per agent, its doses inside
 *  - reference  one card per ROW, each column rendered as a labelled value --
 *               the source is tabular, the screen never is
 *  - notes      a single text card
 *
 * Drug sections use a FlatList: some hold over a hundred agents, and
 * rendering them all up front stalls a mid-range phone.
 */
export function SectionContent({
  section,
  taxonId,
  citations,
  header,
}: {
  section: FormularySection;
  taxonId: string;
  citations: Record<string, string>;
  header?: ReactElement;
}) {
  if (section.kind === 'drugs') {
    return (
      <FlatList
        data={section.agents}
        keyExtractor={(a, i) => `${a.key}-${i}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        initialNumToRender={6}
        windowSize={7}
        renderItem={({ item }) => <AgentCard agent={item} taxonId={taxonId} citations={citations} />}
      />
    );
  }

  if (section.kind === 'reference') {
    return (
      <FlatList
        data={section.rows}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        renderItem={({ item }) => <ReferenceRowCard columns={section.columns} cells={item} />}
      />
    );
  }

  return (
    <FlatList
      data={[section]}
      keyExtractor={() => 'notes'}
      contentContainerStyle={styles.list}
      ListHeaderComponent={header}
      renderItem={() => (
        <View style={styles.card}>
          {section.lines.map((l, i) => (
            <Text key={i} style={styles.noteLine} selectable>
              {l}
            </Text>
          ))}
        </View>
      )}
    />
  );
}

export function AgentCard({
  agent,
  taxonId,
  citations,
}: {
  agent: FormularyAgent;
  taxonId: string;
  citations: Record<string, string>;
}) {
  const { base, brand } = splitAgentName(agent.name);
  return (
    <View style={styles.card}>
      <Text style={styles.agentName} accessibilityRole="header">
        {base}
        {brand ? <Text style={styles.brand}> {brand}</Text> : null}
      </Text>
      {agent.notes?.map((n, i) => <AgentNoteCard key={`n${i}`} text={n.text} refs={n.refs} citations={citations} />)}
      {agent.doses.map((d, i) => (
        <DoseCard key={i} dose={d} agentKey={agent.key} agentName={agent.name} taxonId={taxonId} citations={citations} />
      ))}
    </View>
  );
}

/** Guidance for the drug as a whole in this species, with its study references. */
function AgentNoteCard({ text, refs, citations }: { text: string; refs?: number[]; citations: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.note}>
      <Text style={styles.noteHeading}>Note</Text>
      <Text style={styles.noteLine} selectable>
        {text}
      </Text>
      {refs?.length ? (
        <>
          <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8} style={styles.refsButton}>
            <Text style={styles.refsText}>{refs.length === 1 ? '1 study reference' : `${refs.length} study references`}</Text>
          </Pressable>
          {open ? <CitationSheet visible onClose={() => setOpen(false)} refs={refs} citations={citations} /> : null}
        </>
      ) : null}
    </View>
  );
}

function ReferenceRowCard({ columns, cells }: { columns: string[]; cells: string[] }) {
  const [first, ...rest] = cells;
  return (
    <View style={styles.card}>
      {first ? <Text style={styles.agentName}>{first}</Text> : null}
      {rest.map((value, i) =>
        value ? (
          <View key={i} style={styles.kv}>
            {columns[i + 1] ? <Text style={styles.kvLabel}>{columns[i + 1]}</Text> : null}
            <Text style={styles.kvValue} selectable>
              {value}
            </Text>
          </View>
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: spacing.xxxl,
    gap: layout.cardGap,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.md,
  },
  agentName: { ...typography.title, fontSize: 19, lineHeight: 24, color: colors.textPrimary },
  brand: { ...typography.body, color: colors.textSecondary },
  kv: { gap: spacing.xxs },
  kvLabel: { ...typography.caption, color: colors.textSecondary },
  kvValue: { ...typography.body, color: colors.textPrimary },
  noteLine: { ...typography.body, color: colors.textPrimary },
  note: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderLeftColor: colors.textSecondary,
    borderLeftWidth: 3,
  },
  noteHeading: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '700' },
  refsButton: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  refsText: { ...typography.label, color: colors.accent },
});
