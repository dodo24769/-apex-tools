/**
 * Exports the shipped formulary to CSV for the Excel workbook build.
 *
 *   node scripts/export-xlsx.mjs <out-dir>
 *
 * Three tables, keyed to each other by Species group and Reference number:
 *   doses.csv       one row per dose, with its drug, species group and section
 *   references.csv  one row per study citation, per species group
 *   withheld.csv    the rows held back from the app, with the reason
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, '..', 'src', 'data', 'formulary');
const OUT = process.argv[2] ?? join(HERE, '..', 'export');
mkdirSync(OUT, { recursive: true });

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const taxa = read(join(DATA, 'taxa.json'));
const taxonName = new Map(taxa.map((t) => [t.id, t.name]));

/** Excel reads a leading =, +, - or @ as a formula: prefix those cells. */
const cell = (v) => {
  const s = v === undefined || v === null ? '' : String(v).replace(/\r?\n/g, ' ').trim();
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
};
const csv = (rows) =>
  rows.map((r) => r.map((v) => `"${cell(v).replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n';

const amount = (c) => {
  const range = c.hi != null ? `${c.lo}-${c.hi}` : `${c.lo}`;
  const per = c.per ? `/${c.per}` : '';
  const bound = c.bound === 'max' ? '<=' : c.bound === 'min' ? '>=' : '';
  const basis = c.basis === 'weight' ? '/kg' : c.basis === 'feed' ? ' in feed' : ` (${c.basis})`;
  return `${c.label ? `${c.label}: ` : ''}${bound}${range} ${c.unit}${basis}${per}`;
};

const doses = [[
  'Species group', 'Section', 'Drug', 'Dose as written', 'Species / comment on the dose', 'Route',
  'Frequency', 'Duration', 'Single dose', 'Role', 'PK/PD data', 'Calculated amounts', 'Cap',
  'Reference numbers', 'Notes',
]];
const refs = [['Species group', 'Reference number', 'Study citation']];
const drugNotes = [['Species group', 'Section', 'Drug', 'Note about the drug', 'Reference numbers']];

for (const t of taxa) {
  const f = read(join(DATA, 'taxa', `${t.id}.json`));
  for (const g of f.groups) {
    for (const s of g.sections) {
      if (s.kind !== 'drugs') continue;
      for (const a of s.agents) {
        for (const n of a.notes ?? []) drugNotes.push([t.name, s.title, a.name, n.text, (n.refs ?? []).join(', ')]);
        for (const d of a.doses) {
          doses.push([
            t.name, s.title, a.name, d.text, d.species, (d.routes ?? []).join(', '),
            d.frequency, d.duration, d.once ? 'yes' : '', d.role ?? '', d.pkBacked ? 'yes' : '',
            (d.components ?? []).map(amount).join(' + '),
            d.cap ? `${d.cap.kind === 'perDose' ? 'per dose' : 'course total'} ${d.cap.lo}${d.cap.hi != null ? `-${d.cap.hi}` : ''} ${d.cap.unit}` : '',
            (d.refs ?? []).join(', '), d.notes,
          ]);
        }
      }
    }
  }
  for (const [n, text] of Object.entries(f.citations ?? {})) refs.push([t.name, Number(n), text]);
}

const withheld = [['Species group', 'Section', 'Row as written', 'Why it was held back', 'Doses on that row']];
for (const w of read(join(HERE, 'formulary-withheld.json'))) {
  withheld.push([taxonName.get(w.taxon) ?? w.taxon, w.section, w.name, w.reason, (w.doses ?? []).join(' | ')]);
}

writeFileSync(join(OUT, 'doses.csv'), csv(doses), 'utf8');
writeFileSync(join(OUT, 'references.csv'), csv(refs), 'utf8');
writeFileSync(join(OUT, 'drug-notes.csv'), csv(drugNotes), 'utf8');
writeFileSync(join(OUT, 'withheld.csv'), csv(withheld), 'utf8');
console.log(JSON.stringify({ doses: doses.length - 1, references: refs.length - 1, drugNotes: drugNotes.length - 1, withheld: withheld.length - 1, out: OUT }, null, 2));
