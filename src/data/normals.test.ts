import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { NORMALS } from './normals.ts';

const taxa = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'formulary', 'taxa.json'), 'utf8')) as { id: string }[];
const TOPICS = new Set(['zoo-euthanasia', 'zoo-behavioral-medications', 'zoo-treating-ruminant-parasites', 'zoo-treating-neoplasia-in-zoo-mammals']);

test('every animal group has normal values or an explanation; topics have none', () => {
  for (const { id } of taxa) {
    if (TOPICS.has(id)) assert.equal(id in NORMALS, false, id);
    else assert.ok(id in NORMALS, `missing ${id}`);
  }
  for (const id of Object.keys(NORMALS)) assert.ok(taxa.some((t) => t.id === id), `unknown taxon ${id}`);
});

test('no group renders an empty screen, and every row has at least one value', () => {
  for (const [id, g] of Object.entries(NORMALS)) {
    assert.ok(g.rows.length || g.caveat, `${id} has neither rows nor a caveat`);
    for (const r of g.rows) assert.ok(r.heartRate || r.respiratoryRate || r.temperature, `${id}: ${r.species}`);
  }
});

test('temperatures are plausible Celsius (catches a Fahrenheit value typed in)', () => {
  for (const [id, g] of Object.entries(NORMALS)) {
    for (const r of g.rows) {
      for (const n of (r.temperature ?? '').match(/\d+(\.\d+)?/g) ?? []) {
        const v = Number(n);
        if (v > 5) assert.ok(v <= 45, `${id} ${r.species}: ${r.temperature}`);
      }
    }
  }
});
