import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildVocabulary, repairAgents } from './repair-agents.mjs';


/* The dose data is not in the public repository. These checks run only once it has been imported. */
const HAS_DATA = existsSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'formulary', 'taxa'));
const SKIP = { skip: HAS_DATA ? false : 'no formulary data imported' };

const d = (text) => ({ text, components: [{ lo: 1, unit: 'mg', basis: 'weight' }], routes: ['PO'] });
const row = (name, ...doses) => ({ key: name, name, doses: doses.length ? doses : [d('1 mg/kg PO')] });
const VOCAB = buildVocabulary(['Carboplatin', 'Bleomycin', 'Ketamine', 'Lidocaine', 'Penicillin', 'Trimethoprim', 'Sulfadiazine']);
const names = (r) => r.agents.map((a) => a.name);

test('cross-reference rows are withheld, with their doses', () => {
  const r = repairAgents([row('Lignocaine see Lidocaine', d('50 mg/kg PO')), row('Meloxicam')], 'Additional agents', VOCAB);
  assert.deepEqual(names(r), ['Meloxicam']);
  assert.equal(r.withheld[0].doses[0], '50 mg/kg PO');
});

test('schedule labels and flattened rows are withheld', () => {
  const r = repairAgents([row('SCHEDULE 3'), row('Carboplatin Bleomycin'), row('Ketamine + diazepam Ketamine + xylazine')], 'Oncology', VOCAB);
  assert.deepEqual(names(r), []);
  assert.equal(r.withheld.length, 3);
});

test('combination products are kept', () => {
  const r = repairAgents([row('Trimethoprim sulfadiazine'), row('Penicillin G procaine'), row('Ketamine + medetomidine')], 'Antimicrobials', VOCAB);
  assert.deepEqual(names(r), ['Trimethoprim sulfadiazine', 'Penicillin G procaine', 'Ketamine + medetomidine']);
});

test('wrapped names are joined and keep every dose', () => {
  const r = repairAgents([row('Procaine penicillin G with', d('a')), row('benzathine', d('b')), row('Medetomidine', d('c')), row('Pfizer)', d('e'))], 'x', VOCAB);
  assert.deepEqual(names(r), ['Procaine penicillin G with benzathine', 'Medetomidine']);
  assert.deepEqual(r.agents[0].doses.map((x) => x.text), ['a', 'b']);
  assert.deepEqual(r.agents[1].doses.map((x) => x.text), ['c', 'e']);
});

test('group labels, dangling brackets and bullets are cleaned', () => {
  const r = repairAgents([row('Mustelids Amikacin'), row('Aspirin (acetylsalicylic'), row('Lidocaine'), row('• 2% injectable')], 'x', VOCAB);
  assert.deepEqual(names(r), ['Amikacin', 'Aspirin', 'Lidocaine', 'Lidocaine – 2% injectable']);
});

test('vaccine targets are named as vaccines', () => {
  const r = repairAgents([row('SARS-CoV- 2')], 'Vaccines', VOCAB);
  assert.deepEqual(names(r), ['SARS-CoV-2 vaccine']);
});

test('shipped drug index has no damaged names and no orphans', SKIP, () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'formulary');
  const agents = JSON.parse(readFileSync(join(root, 'agents.json'), 'utf8'));
  const bad = agents
    .map((a) => a.name)
    .filter((n) => /\bsee\b|^schedule\b|\[\d+\]|^[•–\u2014]|[,;:+(–-]$|^(Other|Mustelids?|Viverrids?|Procyonids?) [A-Z]|^SARS-CoV-? ?2$/i.test(n) || /[()]/.test(n.replace(/\([^()]*\)/g, '')));
  assert.deepEqual(bad, []);
  const keys = new Set(agents.map((a) => a.key));
  for (const f of readdirSync(join(root, 'taxa'))) {
    const t = JSON.parse(readFileSync(join(root, 'taxa', f), 'utf8'));
    for (const g of t.groups) for (const s of g.sections) for (const a of s.agents ?? []) assert.ok(keys.has(a.key), `${f}: ${a.name}`);
  }
});

test('no em dashes anywhere in the app source or shipped data', () => {
  const EM = String.fromCharCode(0x2014);
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? (['node_modules', '.git', '.expo'].includes(e.name) ? [] : walk(join(d, e.name))) : [join(d, e.name)]);
  const found = [...walk(join(root, 'src')), ...walk(join(root, 'scripts')), join(root, 'app.json'), join(root, 'README.md')]
    .filter((f) => /\.(tsx?|mjs|json|md)$/.test(f) && readFileSync(f, 'utf8').includes(EM));
  assert.deepEqual(found, []);
});
