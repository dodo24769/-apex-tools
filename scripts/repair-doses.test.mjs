import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { repairDoses } from './repair-doses.mjs';


/* The dose data is not in the public repository. These checks run only once it has been imported. */
const HAS_DATA = existsSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'formulary', 'taxa'));
const SKIP = { skip: HAS_DATA ? false : 'no formulary data imported' };

const real = (text, extra = {}) => ({ text, routes: ['PO'], components: [{ lo: 5, unit: 'mg', basis: 'weight' }], ...extra });

test('a species/comment fragment fills the dose above it', () => {
  const r = repairDoses({ doses: [real('5 mg/kg PO q12h'), { text: 'Ratites/protozoal infections' }] });
  assert.equal(r.doses.length, 1);
  assert.equal(r.doses[0].species, 'Ratites');
  assert.equal(r.doses[0].notes, 'protozoal infections');
});

test('a fragment never overwrites a species already on the dose', () => {
  const r = repairDoses({ doses: [real('5 mg/kg', { species: 'Pigeons' }), { text: 'treat flock' }] });
  assert.equal(r.doses[0].species, 'Pigeons');
  assert.equal(r.doses[0].notes, 'treat flock');
});

test('fragments before any dose become the drug note, joined in order', () => {
  const r = repairDoses({ doses: [{ text: 'acanthocephalans; toxicity documented in', notes: 'x' }, { text: 'species, including raptors,' }, real('20 mg/kg')] });
  assert.equal(r.doses.length, 1);
  assert.equal(r.notes.length, 1);
  assert.match(r.notes[0].text, /^acanthocephalans; toxicity documented in x species, including raptors$/);
});

test('standalone instructions stay as doses', () => {
  const r = repairDoses({ doses: [{ text: 'To effect', notes: 'Induction and maintenance' }] });
  assert.equal(r.doses.length, 1);
});

test('source drug notes are kept and table numbers removed', () => {
  const r = repairDoses({ doses: [], notes: [{ text: 'effective topically (see Table 10-9)', refs: [3] }] });
  assert.deepEqual(r.notes, [{ text: 'effective topically', refs: [3] }]);
});

test('a lone bracket fragment is dropped but its note is kept', () => {
  const r = repairDoses({ doses: [{ text: 'O)', notes: 'Up to 60% with oxygen' }] });
  assert.equal(r.doses.length, 0);
  assert.equal(r.notes[0].text, 'Up to 60% with oxygen');
});

test('shipped data: no drug card is empty, and voriconazole in rabbits carries its note', SKIP, () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'formulary', 'taxa');
  const empty = [];
  let vori = false;
  for (const f of readdirSync(dir)) {
    const t = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    for (const g of t.groups)
      for (const s of g.sections)
        for (const a of s.agents ?? []) {
          if (!a.doses.length && !a.notes?.length) empty.push(`${f}: ${a.name}`);
          if (f === 'rabbits.json' && a.key === 'voriconazole' && a.notes?.[0]?.text.includes('half-life')) vori = true;
        }
  }
  assert.deepEqual(empty, []);
  assert.ok(vori);
});

test('shipped data: no table numbers and no web links', SKIP, () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'formulary', 'taxa');
  const hits = readdirSync(dir).filter((f) => /\bTable\s*\d+[-–.]\d+|https?:\/\/|www\./i.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(hits, []);
});
