/**
 * Imports the formulary from the APEX CALC project into ApexRx.
 *
 *   node scripts/import-formulary.mjs [path-to-exotic-formulary/data]
 *
 * Defaults to ../exotic-formulary/data. Writes src/data/formulary/.
 *
 * This is a TRANSLATION, not a re-extraction: the doses were extracted and
 * audited in that project, and nothing clinical is changed here. What changes:
 *
 *  - Shape: one file per taxon, so the app loads a species only when opened
 *    instead of parsing every dose at launch.
 *  - Provenance removed: page numbers, source ids, table numbers and the
 *    per-kg duplicate field are dropped. Doses keep their numbered study refs.
 *  - Book credits removed: a notes block can end with a figure credit
 *    ("From Smith J. In: Jones K, eds. ... Publisher; 2020") -- that line and
 *    its continuation are dropped. Reference-table rows naming a formulary
 *    are dropped. Clinical lines above a credit are kept.
 *
 * It refuses to write if the dose count changes. Never hand-edit the output.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildVocabulary, repairAgents } from './repair-agents.mjs';
import { normaliseUnit, resolveRates } from './dose-units.mjs';
import { repairDoses } from './repair-doses.mjs';

const HERE =dirname(fileURLToPath(import.meta.url));
const SRC = resolve(process.argv[2] ?? join(HERE, '..', '..', 'exotic-formulary', 'data'));
const OUT = join(HERE, '..', 'src', 'data', 'formulary');
const EXPECTED_DOSES = 14330;

const read = (f) => JSON.parse(readFileSync(join(SRC, f), 'utf8'));

/* Category display order, carried over from the previous app. */
const CATEGORY_ORDER = [
  'antimicrobial', 'antifungal', 'antiviral', 'antiparasitic', 'anesthesia', 'nsaid', 'emergency',
  'behaviour', 'hormone', 'ophthalmic', 'oncology', 'nebulization', 'toxicology', 'vaccine',
  'nutrition', 'euthanasia', 'other', 'reference', 'husbandry',
];
const rankCategory = (c) => {
  const i = CATEGORY_ORDER.indexOf(c);
  return i < 0 ? CATEGORY_ORDER.length : i;
};

const CREDIT_START = /^(From|Modified from|Adapted from|Reprinted from|Reproduced from)\s.+(\bIn:|\beds?\.|\bed\.)/;
const PROVENANCE = /carpenter|bsava|zoowild|zoo and wild mammal|formulary/i;

/* A publisher-library link inside a dose note: an external link and a book
   reference both. Only that sentence goes; the clinical text around it stays. */
const PUBLISHER_LINK = /\s*For proprietary fish formulations see Proprietary fish medicine vendors table at (?:www\.)?bsavalibrary\.com\/[\w-]+[.;]?/g;

/* The citation sheet shows peer-reviewed studies only. A book, a book chapter
   or a formulary is not one, so it is not shipped -- and the dose's reference
   numbers are pruned to those that remain, so no number points at nothing. */
const BOOK_CITATION =
  /\bIn:\s*[A-Z]|\beds?\.|\bManual\s*of|\bTextbook|\bHandbook|\bformulary\b|\b\d+(st|nd|rd|th)\s?(rev\.\s*)?ed\b|Publishing|University Press|\bPress[,;]|\bMosby|\bSaunders|Elsevier(?!\s+B\.?V)|Blackwell(?! Publishing Ltd\. J)|Drug Consult|Personal communication|pers\.\s*comm/i;
// "Plumb's Veterinary Drugs" is a formulary; "Plumb JA" (an author) and
// "C. plumbeus" (a shark) are not.
const PLUMB_BOOK = /Plumb[’']s|Plumb, D\.?C/;
const isBookCitation = (t) => BOOK_CITATION.test(t) || PLUMB_BOOK.test(t);

/* Emergency index: sections a clinician reaches for in a crisis, precomputed so
   the Emergency tab does not parse every taxon at launch. Kinds and their order
   are carried over from the previous app -- crash doses first, euthanasia last,
   because in an emergency the order of the list is itself information. */
const EMERGENCY_MATCH = /emergenc|resuscitat|critical|\bcpr\b|euthanas|fluid therapy|shock|antidote|toxic/i;
const EMERGENCY_KINDS = [
  ['crash', /emergenc|resuscitat|critical|\bcpr\b|cardiopulmonary|shock/i],
  ['fluids', /fluid/i],
  ['tox', /toxic|antidote|poison/i],
  ['euth', /euthanas/i],
];
const emergencyKind = (title) => (EMERGENCY_KINDS.find(([, re]) => re.test(title)) ?? ['other'])[0];
const emergency = [];

const withheldRows = [];
const movedRows = [];
let currentTaxon = '';

const report = {
  taxa: 0, doses: 0, dosesWithheld: 0, thousandsShorthandFixed: 0, rateDosesLabelled: 0, rateDosesNotCalculated: 0, creditLinesDropped: 0, rowsDropped: 0, emptySectionsDropped: 0,
  publisherLinksRemoved: 0, bookCitationsDropped: 0, doseRefsPruned: 0, citationsShipped: 0,
};

function cleanLines(lines = []) {
  const at = lines.findIndex((l) => CREDIT_START.test(l));
  if (at < 0) return lines;
  // A credit is the tail of its block: drop it and every line after it.
  report.creditLinesDropped += lines.length - at;
  return lines.slice(0, at);
}

function dose(x) {
  const d = { text: x.dose };
  if (x.comment) {
    const cleaned = x.comment.replace(PUBLISHER_LINK, () => {
      report.publisherLinksRemoved++;
      return '';
    });
    if (cleaned.trim()) d.notes = cleaned.trim();
  }
  if (x.species) d.species = x.species;
  if (x.routes?.length) d.routes = x.routes;
  if (x.freq) d.frequency = x.freq;
  if (x.freqHours != null) d.frequencyHours = x.freqHours;
  if (x.duration) d.duration = x.duration;
  if (x.once) d.once = true;
  if (x.pk) d.pkBacked = true;
  if (x.role) d.role = x.role === 'CRI' ? 'cri' : 'loading';
  if (x.components?.length) {
    d.components = x.components.map((c) => {
      const o = { lo: c.lo, unit: c.unit, basis: c.basis };
      if (c.hi != null) o.hi = c.hi;
      // "20–60 000 IU/kg" is shorthand for 20 000–60 000. Read literally, the
      // low end is 1,000 times too small.
      if (c.hi != null && c.lo < 1000 && c.hi >= 1000 && c.hi % 1000 === 0) {
        const short = new RegExp(`(^|[^\\d.])${c.lo}\\s*[–-]\\s*${c.hi / 1000}[ ,]000(?!\\d)`);
        if (short.test(x.dose)) {
          o.lo = c.lo * 1000;
          report.thousandsShorthandFixed++;
        }
      }
      if (c.bound) o.bound = c.bound;
      if (c.label) o.label = c.label;
      return o;
    });
  }
  if (x.cap) {
    const o = { lo: x.cap.lo, unit: normaliseUnit(x.cap.unit), kind: x.cap.kind };
    if (x.cap.hi != null) o.hi = x.cap.hi;
    d.cap = o;
  }
  if (d.components && !resolveRates(x.dose, d.components)) {
    // A rate that cannot be tied to its figure is never calculated.
    delete d.components;
    d.rateUnresolved = true;
    report.rateDosesNotCalculated++;
  }
  if (d.components?.some((c) => c.per)) report.rateDosesLabelled++;
  if (x.refs?.length) d.refs = x.refs;
  return d;
}

function section(tb) {
  const title = tb.title ?? '';
  if (tb.type === 'drugs') {
    const raw = (tb.drugs ?? []).map((dr) => ({
      key: dr.key,
      name: dr.name,
      doses: dr.doses.map(dose),
      notes: (dr.notes ?? []).map((n) => ({ text: n.text ?? '', ...(n.refs?.length ? { refs: n.refs } : {}) })),
    }));
    for (const a of raw) report.doses += a.doses.length;
    const repaired = repairAgents(raw, title, VOCAB);
    const withheld = repaired.withheld;
    const agents = [];
    for (const a of repaired.agents) {
      const { doses, notes, moved } = repairDoses(a);
      for (const m of moved) movedRows.push({ taxon: currentTaxon, section: title, agent: a.name, ...m });
      // A drug with neither a dose nor a note is an empty card: never shipped.
      if (!doses.length && !notes.length) {
        withheld.push({ name: a.name, reason: 'no doses or notes in the source', doses: [] });
        continue;
      }
      const out = { ...a, doses };
      if (notes.length) out.notes = notes;
      else delete out.notes;
      agents.push(out);
    }
    for (const w of withheld) {
      report.dosesWithheld += w.doses.length;
      withheldRows.push({ taxon: currentTaxon, section: title, ...w });
    }
    return agents.length ? { kind: 'drugs', title, agents } : null;
  }
  if (tb.type === 'table') {
    const rows = (tb.rows ?? [])
      .map((r) => r.cells.map((c) => String(c ?? '').trim()))
      .filter((cells) => {
        const drop = cells.some((c) => PROVENANCE.test(c));
        if (drop) report.rowsDropped++;
        return !drop && cells.some(Boolean);
      });
    return rows.length ? { kind: 'reference', title, columns: tb.columns ?? [], rows } : null;
  }
  if (tb.type === 'notes') {
    const lines = cleanLines(tb.lines);
    return lines.length ? { kind: 'notes', title, lines } : null;
  }
  return null;
}

const index = read('index.json');
const VOCAB = buildVocabulary(
  index.chapters.flatMap((ch) => read(`chapter-${ch.slug}.json`).tables.flatMap((tb) => (tb.drugs ?? []).map((d) => d.name))),
);
/* Everything is staged in memory and written only after the checks pass --
   in place, never by deleting the folder, so a running dev server keeps
   watching it. */
const pending = new Map();
/* No em dashes in the app: a lone one (an empty cell) becomes "-", any other
   becomes a spaced hyphen. */
const noEmDash = (text) => text.replace(/"\u2014"/g, '"-"').replace(/\s*\u2014\s*/g, ' - ');
/* Every text field in the shipped data: no table numbers and no web links.
   "(see Table 5-38 and Table 5-39)" and "www.example.com" are removed; the
   clinical sentence around them stays. */
const TBL = /Table\s*\d+[-–.]\d+/gi;
const cleanText = (v) =>
  v
    .replace(TBL, '\u0001')
    .replace(/refer to\s*\u0001(?:\s*(?:and|,)\s*\u0001)*\s*/gi, 'refer to the relevant section ')
    .replace(/\s*\(?\s*(?:see|in)?\s*\u0001(?:\s*(?:and|,)\s*\u0001)*\s*\)?/gi, '')
    .replace(/\s*\(\s*see\s*$/i, '')
    .replace(/\s*(?:Available at:\s*)?(?:https?:\/\/|www\.)[\s\S]*?(?=\s*\(accessed|$)/gi, '')
    .replace(/\s*\(accessed[^)]*\)/gi, '')
    .replace(/\s+([.,;)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
const deepClean = (v) =>
  typeof v === 'string' ? cleanText(v) : Array.isArray(v) ? v.map(deepClean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepClean(x)])) : v;
const stage = (rel, text) => pending.set(rel, noEmDash(rel.endsWith('.json') ? JSON.stringify(deepClean(JSON.parse(text))) : text));
const taxonJson = new Map();

const taxa = [];
for (const ch of index.chapters) {
  const file = read(`chapter-${ch.slug}.json`);
  currentTaxon = ch.slug;
  const groups = new Map();
  for (const tb of file.tables) {
    const s = section(tb);
    if (!s) {
      report.emptySectionsDropped++;
      continue;
    }
    const key = tb.cat ?? 'other';
    if (!groups.has(key)) groups.set(key, { category: key, label: tb.catLabel ?? 'Other', icon: tb.catIcon ?? '', sections: [] });
    groups.get(key).sections.push(s);
  }
  const ordered = [...groups.values()].sort((a, b) => rankCategory(a.category) - rankCategory(b.category));

  // Peer-reviewed citations only, and only those a dose actually references.
  const allRefs = file.references ?? {};
  const peerReviewed = new Set(
    Object.entries(allRefs).filter(([, t]) => !isBookCitation(t)).map(([n]) => n),
  );
  const used = new Set();
  for (const g of ordered)
    for (const s of g.sections)
      for (const a of s.agents ?? [])
        for (const d of [...a.doses, ...(a.notes ?? [])]) {
          if (!d.refs) continue;
          const kept = d.refs.filter((r) => peerReviewed.has(String(r)));
          report.doseRefsPruned += d.refs.length - kept.length;
          if (kept.length) d.refs = kept;
          else delete d.refs;
          for (const r of kept) used.add(String(r));
        }
  const citations = {};
  for (const [n, text] of Object.entries(allRefs)) {
    if (!used.has(n)) continue;
    citations[n] = text;
    report.citationsShipped++;
  }
  report.bookCitationsDropped += Object.keys(allRefs).length - peerReviewed.size;

  ordered.forEach((g, gi) => g.sections.forEach((sec, si) => {
    if (sec.kind === 'notes') return;
    if (g.category === 'emergency' || EMERGENCY_MATCH.test(sec.title)) {
      emergency.push({ taxon: ch.slug, group: gi, section: si, title: sec.title, kind: emergencyKind(sec.title) });
    }
  }));
  taxonJson.set(ch.slug, { id: ch.slug, groups: ordered, citations });
  stage(`taxa/${ch.slug}.json`, JSON.stringify(taxonJson.get(ch.slug)));
  taxa.push({ id: ch.slug, name: ch.name, icon: ch.icon, section: ch.section === 'zoo' ? 'zoo' : 'exotics' });
  report.taxa++;
}

if (report.doses !== EXPECTED_DOSES) {
  throw new Error(`Dose count changed: expected ${EXPECTED_DOSES}, got ${report.doses}. Nothing written.`);
}

/* The drug index is built from the REPAIRED sections, so every entry in the
   A–Z list opens to doses, and nothing withheld can be reached from it. */
const byKey = new Map();
for (const t of taxa) {
  const f = taxonJson.get(t.id);
  for (const g of f.groups)
    for (const s of g.sections)
      for (const a of s.agents ?? []) {
        const e = byKey.get(a.key) ?? { key: a.key, names: new Map(), taxa: new Set() };
        e.names.set(a.name, (e.names.get(a.name) ?? 0) + 1);
        e.taxa.add(t.id);
        byKey.set(a.key, e);
      }
}
const taxonOrder = new Map(taxa.map((t, i) => [t.id, i]));
const agents = [...byKey.values()]
  .map((e) => ({
    key: e.key,
    name: [...e.names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
    taxa: [...e.taxa].sort((a, b) => taxonOrder.get(a) - taxonOrder.get(b)),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

writeFileSync(join(HERE, 'formulary-withheld.json'), JSON.stringify(withheldRows, null, 2));
report.rowsWithheld = withheldRows.length;
writeFileSync(join(HERE, 'formulary-moved.json'), JSON.stringify(movedRows, null, 2));
report.fragmentRowsRepaired = movedRows.length;

stage('taxa.json', JSON.stringify(taxa));
const KIND_RANK = { crash: 0, fluids: 1, tox: 2, euth: 3, other: 4 };
const taxonRank = new Map(taxa.map((t, i) => [t.id, i]));
emergency.sort((a, b) => taxonRank.get(a.taxon) - taxonRank.get(b.taxon) || KIND_RANK[a.kind] - KIND_RANK[b.kind]);
stage('emergency.json', JSON.stringify(emergency));
report.emergencySections = emergency.length;

stage('agents.json', JSON.stringify(agents));
stage('abbreviations.json', JSON.stringify(index.abbreviations ?? {}));

/* Static loader map: Metro needs literal require paths to bundle each file,
   and a require inside a function is only evaluated when that taxon opens. */
const loaders = taxa.map((t) => `  ${JSON.stringify(t.id)}: () => require('./taxa/${t.id}.json'),`).join('\n');
stage(
  'loaders.ts',
  `/* GENERATED by scripts/import-formulary.mjs -- do not edit. */
import type { TaxonFormulary } from '@/types';

export const TAXON_LOADERS: Record<string, () => TaxonFormulary> = {
${loaders}
};
`,
);

mkdirSync(join(OUT, 'taxa'), { recursive: true });
for (const [rel, text] of pending) {
  const file = join(OUT, rel);
  let same = false;
  try {
    same = readFileSync(file, 'utf8') === text;
  } catch {}
  if (!same) writeFileSync(file, text);
}
for (const f of readdirSync(join(OUT, 'taxa'))) if (!pending.has(`taxa/${f}`)) rmSync(join(OUT, 'taxa', f));

console.log(JSON.stringify({ ...report, agents: agents.length, out: OUT }, null, 2));
