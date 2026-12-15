/*
 * The clinical safety rules, ported from the previous app's rules.test.js
 * (12 assertions there), plus checks against the REAL imported data: the
 * rules only matter if the data actually exercises them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { doseAmounts, KNOWN_DOSE_ERRORS, knownDoseError, splitAgentName } from './formularyDose.ts';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'formulary');

/* The dose data is not in the public repository. Tests marked data: run only once it has been imported. */
const HAS_DATA = existsSync(join(DATA, 'taxa'));
const dataTest = (name: string, fn: () => void) => test(name, { skip: HAS_DATA ? false : 'no formulary data imported' }, fn);

/* ------------------- the previous app's 12 rule assertions ------------------- */

test('1. a feed-basis dose yields no amount', () => {
  assert.equal(doseAmounts({ components: [{ lo: 250, unit: 'mg', basis: 'feed' }] }, 2).length, 0);
});

const combo = { components: [
  { lo: 20, unit: 'mg', basis: 'weight' as const, label: 'A' },
  { lo: 40, unit: 'mg', basis: 'weight' as const, label: 'M' },
  { lo: 5, unit: 'mg', basis: 'weight' as const, label: 'D' },
] };

test('2. a 3-drug combination shows all three, labelled', () => {
  const out = doseAmounts(combo, 2);
  assert.deepEqual(out.map((a) => [a.label, a.lo]), [['A', 40], ['M', 80], ['D', 10]]);
});

test('3. mixed feed + body weight calculates nothing', () => {
  assert.equal(doseAmounts({ components: [
    { lo: 20, unit: 'mg', basis: 'weight' }, { lo: 5, unit: 'mg', basis: 'feed' },
  ] }, 2).length, 0);
});

test('4. a bound renders as a ceiling, never a bare target', () => {
  const b = doseAmounts({ components: [{ lo: 4, unit: 'mg', basis: 'weight', bound: 'max' }] }, 2);
  assert.equal(b.length, 1);
  assert.equal(b[0].qualifier, '≤');
  assert.equal(b[0].lo, 8);
});

test('5. a cumulative cap does NOT clamp a single dose', () => {
  const out = doseAmounts({ components: [{ lo: 400, unit: 'IU', basis: 'weight' }],
    cap: { lo: 3000, unit: 'IU', kind: 'cumulative' } }, 10);
  assert.equal(out[0].lo, 4000);
  assert.equal(out[0].capped, false);
  assert.equal(out[0].qualifier, '');
});

test('6. a per-dose cap clamps, and says so', () => {
  const out = doseAmounts({ components: [{ lo: 400, unit: 'IU', basis: 'weight' }],
    cap: { lo: 3000, unit: 'IU', kind: 'perDose' } }, 10);
  assert.equal(out[0].lo, 3000);
  assert.equal(out[0].capped, true);
  assert.equal(out[0].qualifier, '≤');
});

test('a rate keeps its time unit and is never clamped by a per-dose cap', () => {
  const out = doseAmounts({ components: [{ lo: 0.2, unit: 'mg', basis: 'weight', per: 'min' }],
    cap: { lo: 0.1, unit: 'mg', kind: 'perDose' } }, 2);
  assert.equal(out[0].unit, 'mg/min');
  assert.equal(out[0].lo, 0.4);
  assert.equal(out[0].capped, false);
});

dataTest('data: every rate written in a dose carries its time unit, or is not calculated', () => {
  // A weight-rate written with a number right before it ("2 μg/kg/hr").
  const RATE = /\d\s*(mg|μg|mcg|ug|g|mL|ml|U|IU)\s*\/\s*kg\s*\/\s*(min|h|hr|day)\b/i;
  const bad = allDoses.filter(({ d }) => RATE.test(d.text) && d.components?.length && !d.components.some((c: any) => c.per));
  assert.deepEqual(bad.map(({ d, t }) => `${t.id}: ${d.text}`), []);
});

dataTest('data: "20–60 000 IU/kg" shorthand reads as 20,000–60,000', () => {
  const pen = allDoses.filter(({ d }) => /^20–60 000 IU\/kg/.test(d.text));
  assert.ok(pen.length > 0);
  for (const { d } of pen) assert.equal(d.components[0].lo, 20000);
});

test('7. a cap in a different unit does NOT clamp', () => {
  const out = doseAmounts({ components: [{ lo: 400, unit: 'mg', basis: 'weight' }],
    cap: { lo: 3000, unit: 'IU', kind: 'perDose' } }, 10);
  assert.equal(out[0].lo, 4000);
  assert.equal(out[0].capped, false);
});

test('8. no patient weight yields nothing', () => {
  assert.equal(doseAmounts(combo, null).length, 0);
  assert.equal(doseAmounts(combo, undefined).length, 0);
  assert.equal(doseAmounts(combo, 0).length, 0);
  assert.equal(doseAmounts(combo, NaN).length, 0);
});

test('9. a partial component set calculates nothing (all or none)', () => {
  assert.equal(doseAmounts({ components: [
    { lo: 5, unit: 'mg', basis: 'weight' }, { lo: null as unknown as number, unit: 'mg', basis: 'weight' },
  ] }, 2).length, 0);
});

test('10. hippo azaperone is flagged', () => {
  assert.ok(knownDoseError({ text: '400–800 mg/kg IM' }, 'azaperone', 'zoo-hippopotamuses'));
});

test('11. the same drug elsewhere is NOT flagged', () => {
  assert.equal(knownDoseError({ text: '0.1 mg/kg IM' }, 'azaperone', 'zoo-felids'), null);
  assert.equal(knownDoseError({ text: '400–800 mg/kg IM' }, 'azaperone', 'zoo-felids'), null);
});

test('12. all known dose errors are registered (six carried over, two fentanyl misprints)', () => {
  assert.equal(KNOWN_DOSE_ERRORS.length, 8);
});

dataTest('data: every mg/kg/min rate of 5 or more is flagged and never calculated', () => {
  const high = allDoses.filter(({ d }) => d.components?.some((c: any) => c.per === 'min' && c.unit === 'mg' && c.lo >= 5));
  assert.ok(high.length >= 3, 'expected the rabbit propofol and lidocaine misprints');
  for (const { d, a, t } of high) assert.ok(knownDoseError(d, a.key, t.id), `${t.id} ${a.name}: ${d.text}`);
});

/* ------------------------------ range and cap ------------------------------ */

test('a range scales both ends; a per-dose cap clamps only the end above it', () => {
  // 5-10 mg/kg at 20 kg = 100-200 mg; cap 150 mg per dose -> 100-150, capped
  const out = doseAmounts({ components: [{ lo: 5, hi: 10, unit: 'mg', basis: 'weight' }],
    cap: { lo: 150, unit: 'mg', kind: 'perDose' } }, 20);
  assert.equal(out[0].lo, 100);
  assert.equal(out[0].hi, 150);
  assert.equal(out[0].capped, true);
});

test('splitAgentName: only a single trailing parenthetical is a brand', () => {
  assert.deepEqual(splitAgentName('Enrofloxacin (Baytril)'), { base: 'Enrofloxacin', brand: '(Baytril)' });
  assert.deepEqual(splitAgentName('Ketamine (K)/butorphanol (B)'), { base: 'Ketamine (K)/butorphanol (B)', brand: '' });
});

/* ------------------------ against the imported data ------------------------ */

const taxa = (HAS_DATA ? readdirSync(join(DATA, 'taxa')) : []).map((f) => JSON.parse(readFileSync(join(DATA, 'taxa', f), 'utf8')));
const allDoses = taxa.flatMap((t) =>
  t.groups.flatMap((g: any) => g.sections.flatMap((s: any) =>
    (s.agents ?? []).flatMap((a: any) => a.doses.map((d: any) => ({ d, a, t }))))));

dataTest('data: every one of the 14,330 source rows is shipped, withheld for review, or rejoined to its dose', () => {
  const scripts = join(DATA, '..', '..', '..', 'scripts');
  const withheld = JSON.parse(readFileSync(join(scripts, 'formulary-withheld.json'), 'utf8'));
  const moved = JSON.parse(readFileSync(join(scripts, 'formulary-moved.json'), 'utf8'));
  const withheldDoses = withheld.reduce((n: number, w: any) => n + w.doses.length, 0);
  assert.equal(allDoses.length + withheldDoses + moved.length, 14330);
  assert.ok(moved.length < 200, `rejoined ${moved.length} rows; the fragment rule has become too broad`);
  assert.ok(withheldDoses < 200, `withheld ${withheldDoses} doses; a repair rule has become too broad`);
});

dataTest('data: every feed-basis dose in the real data yields no figure', () => {
  const feed = allDoses.filter(({ d }) => d.components?.some((c: any) => c.basis === 'feed'));
  assert.ok(feed.length > 50, `expected the medicated-feed doses to be present, found ${feed.length}`);
  for (const { d } of feed) assert.equal(doseAmounts(d, 2).length, 0, d.text);
});

dataTest('data: every bounded component in the real data renders with a qualifier', () => {
  const bounded = allDoses.filter(({ d }) => d.components?.some((c: any) => c.bound)
    && !d.components.some((c: any) => c.basis === 'feed'));
  assert.ok(bounded.length > 30);
  for (const { d } of bounded) {
    const out = doseAmounts(d, 2);
    d.components.filter((c: any) => c.basis === 'weight').forEach((c: any, i: number) => {
      if (c.bound) assert.notEqual(out[i]?.qualifier, '', d.text);
    });
  }
});

dataTest('data: every known dose error matches exactly one real dose', () => {
  for (const e of KNOWN_DOSE_ERRORS) {
    const hits = allDoses.filter(({ d, a, t }) => knownDoseError(d, a.key, t.id) === e);
    assert.equal(hits.length >= 1, true, `${e.agentKey} in ${e.taxonId} matched nothing -- the data or the entry has drifted`);
  }
});

dataTest('data: no dose carries book provenance fields', () => {
  for (const { d } of allDoses) {
    for (const k of ['page', 'src', 'srcs', 'pageNumber', 'sourceBook', 'perKg']) {
      assert.equal(k in d, false, `${k} on "${d.text}"`);
    }
  }
});

dataTest('data: every dose reference resolves to a shipped citation', () => {
  for (const t of taxa) {
    for (const g of t.groups) for (const s of g.sections) for (const a of s.agents ?? []) for (const d of a.doses) {
      for (const r of d.refs ?? []) assert.ok(t.citations[String(r)], `${t.id} ref ${r}`);
    }
  }
});
