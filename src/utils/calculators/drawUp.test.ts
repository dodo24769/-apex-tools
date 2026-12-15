import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compatibleStrengthUnits, drawUpVolume } from './drawUp.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('meloxicam 0.2 mg/kg at 420 g = 0.084 mg; at 1.5 mg/mL that is 0.056 mL', () => {
  const v = drawUpVolume({ lo: 0.084, unit: 'mg' }, { value: 1.5, unit: 'mg/mL' })!;
  near(v.lo, 0.056);
  assert.equal(v.unit, 'mL');
  assert.equal(v.tooSmall, false);
});

test('a range converts both ends', () => {
  const v = drawUpVolume({ lo: 10, hi: 20, unit: 'mg' }, { value: 50, unit: 'mg/mL' })!;
  near(v.lo, 0.2);
  near(v.hi!, 0.4);
});

test('μg dose against an mg/mL strength: 50 μg at 0.5 mg/mL = 0.1 mL (not 100 mL)', () => {
  near(drawUpVolume({ lo: 50, unit: 'μg' }, { value: 0.5, unit: 'mg/mL' })!.lo, 0.1);
});

test('mg dose against a μg/mL strength: 0.3 mg at 300 μg/mL = 1 mL', () => {
  near(drawUpVolume({ lo: 0.3, unit: 'mg' }, { value: 300, unit: 'μg/mL' })!.lo, 1);
});

test('g dose against mg/mL: 1 g at 100 mg/mL = 10 mL', () => {
  near(drawUpVolume({ lo: 1, unit: 'g' }, { value: 100, unit: 'mg/mL' })!.lo, 10);
});

test('units: 2 IU at 100 U/mL = 0.02 mL, and IU and U are the same family', () => {
  const v = drawUpVolume({ lo: 2, unit: 'IU' }, { value: 100, unit: 'U/mL' })!;
  near(v.lo, 0.02);
  assert.equal(v.tooSmall, false);
});

test('exactly 0.02 mL is not flagged, even when floating point lands a hair under', () => {
  // 0.03 / 1.5 = 0.019999999999999997 in floating point.
  assert.equal(drawUpVolume({ lo: 0.03, unit: 'mg' }, { value: 1.5, unit: 'mg/mL' })!.tooSmall, false);
});

test('below 0.02 mL is flagged as unmeasurable', () => {
  assert.equal(drawUpVolume({ lo: 0.01, unit: 'mg' }, { value: 1, unit: 'mg/mL' })!.tooSmall, true);
});

test('a rate keeps its time unit and is not flagged as a syringe draw', () => {
  const v = drawUpVolume({ lo: 0.4, unit: 'mg/min' }, { value: 10, unit: 'mg/mL' })!;
  near(v.lo, 0.04);
  assert.equal(v.unit, 'mL/min');
  assert.equal(drawUpVolume({ lo: 0.001, unit: 'mg/h' }, { value: 10, unit: 'mg/mL' })!.tooSmall, false);
});

test('incompatible units are refused, never guessed', () => {
  assert.equal(drawUpVolume({ lo: 5, unit: 'mg' }, { value: 100, unit: 'IU/mL' }), null);
  assert.equal(drawUpVolume({ lo: 5, unit: 'IU' }, { value: 100, unit: 'mg/mL' }), null);
  assert.equal(drawUpVolume({ lo: 5, unit: 'mL' }, { value: 100, unit: 'mg/mL' }), null);
  assert.equal(drawUpVolume({ lo: 5, unit: 'mg' }, { value: 0, unit: 'mg/mL' }), null);
});

test('compatible strength units follow the dose unit', () => {
  assert.deepEqual(compatibleStrengthUnits('μg/min'), ['mg/mL', 'μg/mL', 'g/mL']);
  assert.deepEqual(compatibleStrengthUnits('IU'), ['IU/mL', 'U/mL']);
  assert.deepEqual(compatibleStrengthUnits('mL'), []);
});
