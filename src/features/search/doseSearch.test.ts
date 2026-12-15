import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { isDoseQuery, searchDoses, tokens } from './doseSearch.ts';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'formulary');
/* The dose data is not in the public repository. Search tests run only once it has been imported. */
const HAS_DATA = existsSync(join(DATA, 'taxa'));
const dataTest = (name: string, fn: () => void) => test(name, { skip: HAS_DATA ? false : 'no formulary data imported' }, fn);
const read = (f: string) => JSON.parse(readFileSync(join(DATA, f), 'utf8'));
const AGENTS = read('agents.json');
const TAXA = read('taxa.json');
const cache = new Map<string, any>();
const load = (id: string) => {
  if (!cache.has(id)) cache.set(id, read(`taxa/${id}.json`));
  return cache.get(id);
};
const full = (q: string) => searchDoses(q, AGENTS, TAXA, load);
const search = (q: string) => full(q).hits;

test('tokens: lowercase, plurals folded, duplicates dropped', () => {
  assert.deepEqual(tokens('Enro  RABBITS rabbit'), ['enro', 'rabbit']);
  assert.equal(isDoseQuery('enro'), false);
  assert.equal(isDoseQuery('enro rabbit'), true);
});

dataTest('"enro rabbit" returns enrofloxacin doses for rabbits, and only those', () => {
  const hits = search('enro rabbit');
  assert.ok(hits.length > 0, 'no hits');
  for (const h of hits) {
    assert.match(h.agent.name, /enro/i);
    assert.ok(/rabbit|lagomorph/i.test(`${h.taxon.name} ${h.dose.species ?? ''} ${h.dose.notes ?? ''}`), `${h.taxon.name}: ${h.dose.text}`);
  }
  assert.ok(hits.some((h) => h.taxon.id === 'rabbits'));
});

dataTest('word order does not matter', () => {
  const a = search('enro rabbit').map((h) => h.dose.text);
  const b = search('rabbit enrofloxacin').map((h) => h.dose.text);
  assert.deepEqual(new Set(a), new Set(b));
});

dataTest('common animal names reach their chapter', () => {
  const hits = search('meloxicam tortoise');
  assert.ok(hits.length > 0);
  assert.ok(hits.every((h) => /tortoise|reptile/i.test(`${h.taxon.name} ${h.dose.species ?? ''} ${h.dose.notes ?? ''}`)));
});

dataTest('a species named on the dose ranks first', () => {
  const r = full('meloxicam python');
  assert.deepEqual(r.unmatched, []);
  assert.match(r.hits[0].dose.species ?? '', /python/i);
});

dataTest('no species-specific dose: falls back to the chapter and says which words matched nothing', () => {
  const r = full('meloxicam bearded dragon');
  assert.ok(r.hits.length > 0);
  assert.deepEqual(r.unmatched, ['bearded']);
  assert.ok(r.hits.every((h) => h.taxon.id === 'reptiles' || /dragon/i.test(h.dose.species ?? '')));
});

dataTest('the fallback never drops the drug', () => {
  assert.deepEqual(search('zzzqx rabbit'), []);
});

dataTest('nonsense finds nothing', () => {
  assert.deepEqual(search('enro zzzqx'), []);
  assert.deepEqual(full('enro zzzqx').unmatched, []);
});
