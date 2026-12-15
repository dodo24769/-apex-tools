import type {
  AgentIndexEntry,
  FormularyAgent,
  FormularySection,
  TaxonEntry,
  TaxonFormulary,
} from '@/types';

import abbreviations from './formulary/abbreviations.json';
import agents from './formulary/agents.json';
import emergency from './formulary/emergency.json';
import { TAXON_LOADERS } from './formulary/loaders';
import taxa from './formulary/taxa.json';

/**
 * Read access to the imported formulary.
 *
 * Lives OUTSIDE src/data/formulary/ on purpose: the importer deletes and
 * rewrites that folder on every run, and would take this file with it.
 *
 * The small indexes (taxa, agents, emergency) load with the app. Each taxon's
 * doses load only when that taxon is first opened, then stay cached.
 */

export const TAXA = taxa as TaxonEntry[];
export const AGENTS = agents as AgentIndexEntry[];
export const ABBREVIATIONS = abbreviations as Record<string, string>;

export type EmergencyKind = 'crash' | 'fluids' | 'tox' | 'euth' | 'other';

export interface EmergencyEntry {
  taxon: string;
  group: number;
  section: number;
  title: string;
  kind: EmergencyKind;
}
export const EMERGENCY = emergency as EmergencyEntry[];

export const EMERGENCY_KIND_LABEL: Record<EmergencyKind, string> = {
  crash: 'Crash doses',
  fluids: 'Fluids',
  tox: 'Toxicology',
  euth: 'Euthanasia',
  other: 'Emergency',
};

const TAXON_BY_ID = new Map(TAXA.map((t) => [t.id, t]));
const AGENT_BY_KEY = new Map(AGENTS.map((a) => [a.key, a]));
const cache = new Map<string, TaxonFormulary>();

export function taxonEntry(id: string | undefined): TaxonEntry | undefined {
  return id ? TAXON_BY_ID.get(id) : undefined;
}

export function agentEntry(key: string | undefined): AgentIndexEntry | undefined {
  return key ? AGENT_BY_KEY.get(key) : undefined;
}

/** The full formulary for one taxon, or undefined for an unknown id. */
export function loadTaxon(id: string | undefined): TaxonFormulary | undefined {
  if (!id) return undefined;
  const hit = cache.get(id);
  if (hit) return hit;
  const load = TAXON_LOADERS[id];
  if (!load) return undefined;
  const data = load();
  cache.set(id, data);
  return data;
}

/** A section addressed as "groupIndex.sectionIndex" -- stable for a given import. */
export function sectionAt(
  taxon: TaxonFormulary,
  address: string | undefined,
): { section: FormularySection; groupLabel: string } | undefined {
  const m = /^(\d+)\.(\d+)$/.exec(address ?? '');
  if (!m) return undefined;
  const group = taxon.groups[Number(m[1])];
  const section = group?.sections[Number(m[2])];
  return section ? { section, groupLabel: group.label } : undefined;
}

/** Every appearance of an agent across the taxa it is recorded in. */
export function agentAcrossTaxa(key: string): { taxon: TaxonEntry; formulary: TaxonFormulary; sectionTitle: string; agent: FormularyAgent }[] {
  const entry = agentEntry(key);
  if (!entry) return [];
  const out: { taxon: TaxonEntry; formulary: TaxonFormulary; sectionTitle: string; agent: FormularyAgent }[] = [];
  for (const taxonId of entry.taxa) {
    const taxon = taxonEntry(taxonId);
    const formulary = loadTaxon(taxonId);
    if (!taxon || !formulary) continue;
    for (const g of formulary.groups) {
      for (const s of g.sections) {
        if (s.kind !== 'drugs') continue;
        for (const a of s.agents) if (a.key === key) out.push({ taxon, formulary, sectionTitle: s.title, agent: a });
      }
    }
  }
  return out;
}

/** Case-insensitive substring search over agent names, best matches first. */
export function searchAgents(query: string, limit = 60): AgentIndexEntry[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts: AgentIndexEntry[] = [];
  const contains: AgentIndexEntry[] = [];
  for (const a of AGENTS) {
    const name = a.name.toLowerCase();
    if (name.startsWith(q)) starts.push(a);
    else if (name.includes(q)) contains.push(a);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}
