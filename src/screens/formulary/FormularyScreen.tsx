import { Ionicons } from '@expo/vector-icons';
import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DoseCard } from '@/components/formulary/DoseCard';
import { WeightBar } from '@/components/formulary/WeightBar';
import { NavPressable } from '@/components/ui/NavPressable';
import { AGENTS, loadTaxon, TAXA, taxonEntry } from '@/data/formularyStore';
import { isDoseQuery, searchDoses, type DoseHit } from '@/features/search/doseSearch';
import { colors, layout, radii, spacing, touchTarget, typography } from '@/theme';
import type { AgentIndexEntry } from '@/types';
import { splitAgentName } from '@/utils/calculators';

/*
 * Every drug, A to Z, with a letter bar pinned above the list. Rows have FIXED
 * heights so getItemLayout is exact and a letter tap lands on its heading
 * every time, however far down the list it is.
 */

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];
const HEADER_H = 44;
const ROW_H = 84; // card 76 + 8 gap

type Row = { type: 'header'; letter: string; key: string } | { type: 'agent'; agent: AgentIndexEntry; key: string };

const letterOf = (name: string) => {
  const c = name.trim().charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
};

const SORTED = [...AGENTS].sort((a, b) => {
  const la = letterOf(a.name);
  const lb = letterOf(b.name);
  if (la !== lb) return LETTERS.indexOf(la) - LETTERS.indexOf(lb);
  return a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true });
});

function buildRows(agents: AgentIndexEntry[]) {
  const rows: Row[] = [];
  const letterIndex = new Map<string, number>();
  for (const agent of agents) {
    const letter = letterOf(agent.name);
    if (!letterIndex.has(letter)) {
      letterIndex.set(letter, rows.length);
      rows.push({ type: 'header', letter, key: `h-${letter}` });
    }
    rows.push({ type: 'agent', agent, key: agent.key });
  }
  const offsets: number[] = [];
  let y = 0;
  for (const r of rows) {
    offsets.push(y);
    y += r.type === 'header' ? HEADER_H : ROW_H;
  }
  return { rows, letterIndex, offsets };
}

export function FormularyScreen() {
  const [query, setQuery] = useState('');
  const listRef = useRef<FlatList<Row>>(null);
  // Typing stays responsive while a multi-word search reads the species files.
  const deferred = useDeferredValue(query);
  const doseMode = isDoseQuery(deferred);
  const doseResult = useMemo(() => (doseMode ? searchDoses(deferred, AGENTS, TAXA, loadTaxon) : undefined), [deferred, doseMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Single word: filter the A–Z list. More words are a dose search (below).
    const words = q.split(/\s+/).filter(Boolean);
    return words.length ? SORTED.filter((a) => words.every((w) => a.name.toLowerCase().includes(w))) : SORTED;
  }, [query]);
  const { rows, letterIndex, offsets } = useMemo(() => buildRows(filtered), [filtered]);

  const jump = (letter: string) => {
    const i = letterIndex.get(letter);
    if (i === undefined) return;
    listRef.current?.scrollToOffset({ offset: offsets[i], animated: false });
  };

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          Formulary
        </Text>
        <View style={styles.searchBox}>
          <Ionicons aria-hidden name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Drug, or drug + animal: enro rabbit"
            placeholderTextColor={colors.textDisabled}
            selectionColor={colors.accent}
            autoCorrect={false}
            autoCapitalize="none"
            style={styles.searchInput}
            accessibilityLabel="Search drugs"
          />
        </View>
        {doseMode ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.letters}>
          {LETTERS.map((l) => {
            const has = letterIndex.has(l);
            return (
              <Pressable
                key={l}
                onPress={() => jump(l)}
                disabled={!has}
                accessibilityRole="button"
                accessibilityLabel={l === '#' ? 'Numbers and symbols' : `Letter ${l}`}
                aria-disabled={!has}
                style={({ pressed }) => [styles.letter, pressed && styles.letterPressed]}>
                <Text style={[styles.letterText, !has && styles.letterOff]}>{l}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        )}
      </View>

      {doseMode ? (
        <DoseResults query={deferred} hits={doseResult?.hits ?? []} unmatched={doseResult?.unmatched ?? []} />
      ) : (

      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        initialNumToRender={20}
        windowSize={11}
        getItemLayout={(_, index) => ({
          length: rows[index]?.type === 'header' ? HEADER_H : ROW_H,
          offset: offsets[index] ?? 0,
          index,
        })}
        ListEmptyComponent={<Text style={styles.empty}>No drugs match “{query.trim()}”.</Text>}
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles.header}>
                <Text style={styles.headerText} accessibilityRole="header">
                  {item.letter}
                </Text>
              </View>
            );
          }
          const { base, brand } = splitAgentName(item.agent.name);
          const species = item.agent.taxa.map((t) => taxonEntry(t)?.name).filter(Boolean);
          return (
            <View style={styles.row}>
              <NavPressable
                href={{ pathname: '/agent/[agent]', params: { agent: item.agent.key } }}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
                <View style={styles.cardText}>
                  <Text style={styles.name} numberOfLines={1}>
                    {base}
                    {brand ? <Text style={styles.brand}> {brand}</Text> : null}
                  </Text>
                  <Text style={styles.species} numberOfLines={1}>
                    {species.join(' · ')}
                  </Text>
                </View>
                <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
              </NavPressable>
            </View>
          );
        }}
      />
      )}
    </SafeAreaView>
  );
}

/** Every dose matching a drug + animal search, as dose cards with where each came from. */
function DoseResults({ query, hits, unmatched }: { query: string; hits: DoseHit[]; unmatched: string[] }) {
  return (
    <FlatList
      data={hits}
      keyExtractor={(h, i) => `${h.taxon.id}|${h.agent.key}|${i}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.doseList}
      initialNumToRender={6}
      ListHeaderComponent={
        <View style={styles.doseHeader}>
          <WeightBar />
          {hits.length ? (
            <Text style={styles.resultCount}>
              {hits.length === 150 ? 'First 150 doses' : `${hits.length} dose${hits.length === 1 ? '' : 's'}`}
            </Text>
          ) : null}
          {unmatched.length ? (
            <View style={styles.fallback} accessibilityRole="alert">
              <Text style={styles.fallbackText}>
                No dose mentions “{unmatched.join(' ')}”. Showing doses for the wider group. Check the species on each card.
              </Text>
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>No doses match “{query.trim()}”. Try the drug alone, or a broader animal (reptile, bird, rodent).</Text>}
      renderItem={({ item }) => (
        <View style={styles.hit}>
          <NavPressable
            href={{ pathname: '/agent/[agent]', params: { agent: item.agent.key } }}
            style={({ pressed }) => [styles.hitHead, pressed && styles.cardPressed]}>
            <View style={styles.cardText}>
              <Text style={styles.name}>{item.agent.name}</Text>
              <Text style={styles.species} numberOfLines={1}>
                {item.taxon.name} · {item.sectionTitle}
              </Text>
            </View>
            <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.textSecondary} />
          </NavPressable>
          <DoseCard dose={item.dose} agentKey={item.agent.key} agentName={item.agent.name} taxonId={item.taxon.id} citations={item.citations} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  doseList: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  doseHeader: { gap: spacing.sm, paddingTop: spacing.md },
  resultCount: { ...typography.caption, color: colors.textSecondary },
  fallback: { borderLeftColor: colors.statusDueSoon, borderLeftWidth: 3, paddingLeft: spacing.md, paddingVertical: spacing.xs },
  fallbackText: { ...typography.body, color: colors.textPrimary },
  hit: { gap: spacing.xs },
  hitHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.md },
  fill: { flex: 1, backgroundColor: colors.background },
  top: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    paddingHorizontal: layout.screenPaddingX,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...typography.display, color: colors.textPrimary },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  searchInput: { ...typography.body, flex: 1, minHeight: touchTarget, color: colors.textPrimary },
  letters: { gap: spacing.xxs },
  letter: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.sm },
  letterPressed: { backgroundColor: colors.surfaceRaised },
  letterText: { ...typography.heading, color: colors.accent },
  letterOff: { color: colors.textDisabled },
  list: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  empty: { ...typography.body, color: colors.textSecondary, paddingTop: spacing.lg },
  header: { height: HEADER_H, justifyContent: 'flex-end', paddingBottom: spacing.xs },
  headerText: { ...typography.title, color: colors.accent },
  row: { height: ROW_H, paddingBottom: 8 },
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    paddingHorizontal: layout.cardPadding,
  },
  cardPressed: { backgroundColor: colors.surfaceRaised },
  cardText: { flex: 1, gap: spacing.xxs },
  name: { ...typography.heading, color: colors.textPrimary },
  brand: { ...typography.body, color: colors.textSecondary },
  species: { ...typography.caption, color: colors.textSecondary },
});
