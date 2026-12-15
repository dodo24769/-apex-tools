import type { AgentIndexEntry, FormularyAgent, FormularyDose, TaxonEntry, TaxonFormulary } from '../../types/formulary.ts';

/**
 * Search the way a clinician types: "enro rabbit", "melox beardie",
 * "ivermectin tortoise". Each word is matched against the drug name OR the
 * animal -- the species chapter, or the species written on the dose itself --
 * and a dose is a hit only when EVERY word is accounted for.
 *
 * Words are prefixes ("enro" finds Enrofloxacin) and plurals are ignored
 * ("rabbits" = "rabbit"). Common animal names map to their chapters
 * ("budgie" -> Birds); this is taxonomy, not clinical content.
 */

export interface DoseHit {
  agent: FormularyAgent;
  dose: FormularyDose;
  taxon: TaxonEntry;
  sectionTitle: string;
  citations: Record<string, string>;
  /** Higher is a better match: the animal named on the dose beats the chapter alone. */
  score: number;
}

const ANIMAL_ALIASES: Record<string, string[]> = {
  bunny: ['rabbits', 'zoo-lagomorphs-rabbits-pikas-and-hares'],
  rabbit: ['rabbits', 'zoo-lagomorphs-rabbits-pikas-and-hares'],
  hare: ['zoo-lagomorphs-rabbits-pikas-and-hares'],
  parrot: ['birds'], budgie: ['birds'], budgerigar: ['birds'], cockatiel: ['birds'], cockatoo: ['birds'],
  macaw: ['birds'], pigeon: ['birds'], raptor: ['birds'], owl: ['birds'], hawk: ['birds'], falcon: ['birds'],
  canary: ['birds'], finch: ['birds'], psittacine: ['birds'], avian: ['birds'],
  chicken: ['poultry'], hen: ['poultry'], duck: ['poultry'], goose: ['poultry'], quail: ['poultry'], turkey: ['poultry'],
  tortoise: ['reptiles'], turtle: ['reptiles'], terrapin: ['reptiles'], chelonian: ['reptiles'], snake: ['reptiles'],
  python: ['reptiles'], boa: ['reptiles'], lizard: ['reptiles'], gecko: ['reptiles'], iguana: ['reptiles'],
  dragon: ['reptiles'], beardie: ['reptiles'], chameleon: ['reptiles'], reptile: ['reptiles'],
  frog: ['amphibians'], toad: ['amphibians'], salamander: ['amphibians'], newt: ['amphibians'], axolotl: ['amphibians'],
  guinea: ['rodents'], hamster: ['rodents'], rat: ['rodents'], mouse: ['rodents'], mice: ['rodents'],
  gerbil: ['rodents'], chinchilla: ['rodents'], degu: ['rodents'], rodent: ['rodents', 'zoo-rodents'],
  koi: ['fish'], goldfish: ['fish'], pig: ['mini-pigs', 'zoo-suids'], glider: ['sugar-gliders'],
  monkey: ['primates'], marmoset: ['primates'], lemur: ['primates'],
  deer: ['zoo-cervids'], alpaca: ['zoo-camelids-alpacas-camels-guanacos-llamas'], llama: ['zoo-camelids-alpacas-camels-guanacos-llamas'],
  camel: ['zoo-camelids-alpacas-camels-guanacos-llamas'], kangaroo: ['zoo-marsupials'], wallaby: ['zoo-marsupials'],
  dolphin: ['zoo-whales-and-dolphins'], whale: ['zoo-whales-and-dolphins'], seal: ['zoo-seals-sea-lions-and-walruses'],
  lion: ['zoo-felids', 'zoo-seals-sea-lions-and-walruses'], tiger: ['zoo-felids'], cat: ['zoo-felids'],
  wolf: ['zoo-canids'], fox: ['zoo-canids', 'wildlife'], horse: ['zoo-equids'], zebra: ['zoo-equids'],
  sheep: ['zoo-goats-and-sheep'], goat: ['zoo-goats-and-sheep'], cattle: ['zoo-cattle-and-antelope'], antelope: ['zoo-cattle-and-antelope'],
  hedgehog: ['hedgehogs', 'zoo-insectivores-hedgehogs-moles-shrews-tenr'], otter: ['zoo-small-omnivores-and-carnivores'],
  skunk: ['zoo-small-omnivores-and-carnivores'], raccoon: ['zoo-small-omnivores-and-carnivores'], panda: ['zoo-small-omnivores-and-carnivores'],
  hippo: ['zoo-hippopotamuses'], rhino: ['zoo-rhinoceroses'], giraffe: ['zoo-giraffe-and-okapi'], bear: ['zoo-bears'],
  bat: ['zoo-bats'], spider: ['invertebrates'], tarantula: ['invertebrates'], snail: ['invertebrates'],
};

export const normalise = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** "rabbits" -> "rabbit", "mice" stays, "enro" stays. */
const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

export const tokens = (query: string) => [...new Set(normalise(query).split(' ').filter((t) => t.length >= 2).map(singular))];

const wordsOf = (s: string) => normalise(s).split(' ').filter(Boolean).map(singular);
const prefixHit = (token: string, words: string[]) => words.some((w) => w.startsWith(token));

/** Taxon ids a token names: by chapter title or by common name. */
function taxaForToken(token: string, taxa: TaxonEntry[]): Set<string> {
  const out = new Set<string>();
  for (const t of taxa) if (prefixHit(token, wordsOf(t.name))) out.add(t.id);
  for (const [alias, ids] of Object.entries(ANIMAL_ALIASES)) if (alias.startsWith(token) && token.length >= 3) ids.forEach((id) => out.add(id));
  return out;
}

/** Two or more words search doses; a single word filters the drug list. */
export const isDoseQuery = (query: string) => tokens(query).length >= 2;

export interface DoseSearchResult {
  hits: DoseHit[];
  /**
   * Words no dose mentions, dropped to fall back to the whole chapter:
   * "meloxicam bearded dragon" has no bearded-dragon dose, so it shows the
   * Reptiles doses and says so. Empty for an exact match.
   */
  unmatched: string[];
}

export function searchDoses(
  query: string,
  agents: AgentIndexEntry[],
  taxa: TaxonEntry[],
  loadTaxon: (id: string) => TaxonFormulary | undefined,
  limit = 150,
): DoseSearchResult {
  const exact = run(query, agents, taxa, loadTaxon, limit, false);
  if (exact.hits.length) return exact;
  return run(query, agents, taxa, loadTaxon, limit, true);
}

function run(
  query: string,
  agents: AgentIndexEntry[],
  taxa: TaxonEntry[],
  loadTaxon: (id: string) => TaxonFormulary | undefined,
  limit: number,
  relaxed: boolean,
): DoseSearchResult {
  const ts = tokens(query);
  const unmatched = new Set<string>();
  if (!ts.length) return { hits: [], unmatched: [] };
  const taxonById = new Map(taxa.map((t) => [t.id, t]));
  const tokenTaxa = new Map(ts.map((t) => [t, taxaForToken(t, taxa)]));

  // Candidate drugs: the name accounts for at least one word, and every word
  // the name does not account for could still be an animal.
  const candidates: { entry: AgentIndexEntry; rest: string[]; drugWord: boolean }[] = [];
  for (const entry of agents) {
    const words = wordsOf(entry.name);
    const named = ts.filter((t) => prefixHit(t, words));
    if (!named.length) continue;
    candidates.push({ entry, rest: ts.filter((t) => !named.includes(t)), drugWord: named.some((t) => tokenTaxa.get(t)!.size === 0) });
  }
  // "enro rabbit": Enrofloxacin is named by a word that is not an animal, so a
  // "Rabbit haemorrhagic disease vaccine" -- named only by the animal word --
  // is not what was meant. Keep those only when nothing better exists.
  const anyDrugWord = candidates.some((c) => c.drugWord);
  if (anyDrugWord) candidates.splice(0, candidates.length, ...candidates.filter((c) => c.drugWord));

  const hits: DoseHit[] = [];
  for (const { entry, rest } of candidates) {
    for (const taxonId of entry.taxa) {
      // A word the chapter itself satisfies ("rabbit" in Rabbits) needs no
      // further check; any other word must be written on the dose.
      const chapterWords = rest.filter((t) => tokenTaxa.get(t)!.has(taxonId));
      const doseWords = rest.filter((t) => !chapterWords.includes(t));
      const taxon = taxonById.get(taxonId);
      if (!taxon) continue;
      const formulary = loadTaxon(taxonId);
      if (!formulary) continue;
      for (const g of formulary.groups) {
        for (const s of g.sections) {
          if (s.kind !== 'drugs') continue;
          for (const agent of s.agents) {
            if (agent.key !== entry.key) continue;
            for (const dose of agent.doses) {
              const text = wordsOf(`${dose.species ?? ''} ${dose.notes ?? ''}`);
              const missing = doseWords.filter((t) => !prefixHit(t, text));
              // Relaxed: a word may go unmatched only when another word already
              // placed the dose in the right animal chapter.
              if (missing.length && !(relaxed && chapterWords.length)) continue;
              missing.forEach((t) => unmatched.add(t));
              const onDose = rest.filter((t) => prefixHit(t, wordsOf(dose.species ?? ''))).length;
              hits.push({ agent, dose, taxon, sectionTitle: s.title, citations: formulary.citations, score: onDose * 2 + chapterWords.length });
            }
          }
        }
      }
    }
  }
  // Best match first, then the order drugs and chapters appear in.
  const ranked = hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => b.h.score - a.h.score || a.i - b.i)
    .slice(0, limit)
    .map(({ h }) => h);
  return { hits: ranked, unmatched: ranked.length ? [...unmatched] : [] };
}
