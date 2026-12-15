/*
 * Expected values are hand-worked or computed independently (in Python, not by
 * re-running this code) and written as literals. A test that recomputed the
 * app's own expression would pass whatever that expression said.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  calcBloodSample, calcCriBag, calcCriSyringe, calcDextrose, calcDilution, calcDoseScaling,
  calcDoseVolume, calcDripRate, calcEnergy, calcFluidPlan, calcTransfusion, convertMass,
  convertPressure, convertTemperature, formatFigure, parseNumber,
} from './index.ts';

const near = (actual: number, expected: number, tol = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected}, got ${actual}`);
const value = <T>(r: { ok: boolean; value?: T; reason?: string }): T => {
  assert.equal(r.ok, true, `expected ok, got refusal: ${r.reason}`);
  return r.value as T;
};
const reason = (r: { ok: boolean; reason?: string }) => {
  assert.equal(r.ok, false, 'expected a refusal');
  return r.reason as string;
};

/* ------------------------------ core ------------------------------ */
test('parseNumber: decimal comma is a decimal point, not a thousands separator', () => {
  assert.equal(parseNumber('0,5'), 0.5);
  assert.equal(parseNumber('0.5'), 0.5);
  assert.equal(parseNumber(' 12 '), 12);
  assert.equal(parseNumber('.25'), 0.25);
});
test('parseNumber: anything that is not exactly one number is undefined', () => {
  for (const bad of ['', ' ', '1.2.3', '1,5,0', '5 mg', 'abc', '--1', '1e3', 'Infinity']) {
    assert.equal(parseNumber(bad), undefined, JSON.stringify(bad));
  }
});
test('formatFigure: precision follows magnitude', () => {
  assert.equal(formatFigure(0.07), '0.07');
  assert.equal(formatFigure(0.0123), '0.012');
  assert.equal(formatFigure(0.004567), '0.0046');
  assert.equal(formatFigure(1.555), '1.56');
  assert.equal(formatFigure(55.555), '55.6');
  assert.equal(formatFigure(555.6), '556');
  assert.equal(formatFigure(0), '0');
  assert.equal(formatFigure(NaN), '-');
  assert.equal(formatFigure(0.0000001), '0.0000001'); // no exponent notation
});

/* ------------------------------ dose ------------------------------ */
test('dose: 350 g at 10 mg/kg, 50 mg/mL -> 3.5 mg, 0.07 mL', () => {
  const v = value(calcDoseVolume({ weight: { value: 350, unit: 'g' }, doseMgPerKg: 10, concentrationMgPerMl: 50 }));
  near(v.totalMg, 3.5);
  near(v.volumeMl, 0.07);
});
test('dose: g and kg give the same answer', () => {
  const a = value(calcDoseVolume({ weight: { value: 2500, unit: 'g' }, doseMgPerKg: 5, concentrationMgPerMl: 10 }));
  const b = value(calcDoseVolume({ weight: { value: 2.5, unit: 'kg' }, doseMgPerKg: 5, concentrationMgPerMl: 10 }));
  near(a.volumeMl, 1.25);
  near(b.volumeMl, 1.25);
});
test('dose: a volume too small to measure warns, and still calculates', () => {
  const r = calcDoseVolume({ weight: { value: 20, unit: 'g' }, doseMgPerKg: 1, concentrationMgPerMl: 10 });
  near(value(r).volumeMl, 0.002);
  assert.match((r as any).warnings[0], /below what a 1 mL syringe/);
});
test('dose: missing or zero inputs refuse, naming the field', () => {
  assert.match(reason(calcDoseVolume({ doseMgPerKg: 1, concentrationMgPerMl: 1 })), /patient weight/);
  assert.match(reason(calcDoseVolume({ weight: { value: 1, unit: 'kg' }, doseMgPerKg: 1, concentrationMgPerMl: 0 })), /more than zero/);
});

/* ---------------------------- dilution ---------------------------- */
test('dilution: 100 -> 10 mg/mL in 10 mL = 1 mL stock + 9 mL diluent', () => {
  const v = value(calcDilution({ stockConcentration: 100, targetConcentration: 10, finalVolumeMl: 10 }));
  near(v.stockMl, 1);
  near(v.diluentMl, 9);
});
test('dilution: cannot dilute to a stronger solution', () => {
  assert.match(reason(calcDilution({ stockConcentration: 10, targetConcentration: 10, finalVolumeMl: 5 })), /lower than the stock/);
});

/* ----------------------------- fluids ----------------------------- */
test('fluids: 400 g, 100 mL/kg/day, 5% over 24 h -> 20 mL deficit, 2.5 mL/hr', () => {
  const v = value(calcFluidPlan({
    weight: { value: 400, unit: 'g' }, maintenanceMlPerKgDay: 100, dehydrationPct: 5,
    replaceOverHours: 24, ongoingLossesMlPerDay: 0,
  }));
  near(v.deficitMl, 20);
  near(v.maintenanceMlPerDay, 40);
  near(v.mlPerHour, 2.5);
  near(v.mlPerHourAfterDeficit, 40 / 24);
});
test('fluids: deficit over 48 h and losses included', () => {
  // 1 kg, 60 mL/kg/day = 60/day = 2.5/hr; 8% = 80 mL over 48 h = 1.6667/hr; losses 24/day = 1/hr
  const v = value(calcFluidPlan({
    weight: { value: 1, unit: 'kg' }, maintenanceMlPerKgDay: 60, dehydrationPct: 8,
    replaceOverHours: 48, ongoingLossesMlPerDay: 24,
  }));
  near(v.mlPerHour, 2.5 + 80 / 48 + 1);
});
test('fluids: no dehydration needs no replacement period', () => {
  const v = value(calcFluidPlan({ weight: { value: 1, unit: 'kg' }, maintenanceMlPerKgDay: 48, dehydrationPct: 0, ongoingLossesMlPerDay: 0 }));
  near(v.mlPerHour, 2);
});
test('fluids: a deficit without hours refuses; 100% dehydration refuses', () => {
  assert.match(reason(calcFluidPlan({ weight: { value: 1, unit: 'kg' }, maintenanceMlPerKgDay: 50, dehydrationPct: 5, ongoingLossesMlPerDay: 0 })), /hours/);
  assert.match(reason(calcFluidPlan({ weight: { value: 1, unit: 'kg' }, maintenanceMlPerKgDay: 50, dehydrationPct: 100, replaceOverHours: 24, ongoingLossesMlPerDay: 0 })), /less than 100/);
});

/* ---------------------------- drip rate --------------------------- */
test('drip: 60 mL/hr on a 20 drop/mL set -> 20 drops/min, one every 3 s', () => {
  const v = value(calcDripRate({ mlPerHour: 60, dropFactor: 20 }));
  near(v.dropsPerMinute, 20);
  near(v.secondsPerDrop, 3);
});
test('drip: a microdrip set gives drops/min equal to mL/hr', () => {
  near(value(calcDripRate({ mlPerHour: 7, dropFactor: 60 })).dropsPerMinute, 7);
});
test('drip: an unknown set factor refuses', () => {
  assert.match(reason(calcDripRate({ mlPerHour: 10, dropFactor: 12 as any })), /drop factor/);
});

/* ------------------------------- CRI ------------------------------ */
test('cri syringe: 10 kg, 5 mcg/kg/min, 2 mg/mL -> 3 mg/hr, 1.5 mL/hr', () => {
  const v = value(calcCriSyringe({ weight: { value: 10, unit: 'kg' }, doseRate: 5, unit: 'mcg/kg/min', concentrationMgPerMl: 2 }));
  near(v.mgPerHour, 3);
  near(v.mlPerHour, 1.5);
});
test('cri syringe: every unit converts to the same mg/hr', () => {
  // 0.3 mg/kg/hr = 300 mcg/kg/hr = 5 mcg/kg/min = 0.005 mg/kg/min  (x 10 kg = 3 mg/hr)
  for (const [rate, unit] of [[0.3, 'mg/kg/hr'], [300, 'mcg/kg/hr'], [5, 'mcg/kg/min'], [0.005, 'mg/kg/min']] as const) {
    near(value(calcCriSyringe({ weight: { value: 10, unit: 'kg' }, doseRate: rate, unit, concentrationMgPerMl: 1 })).mgPerHour, 3, 1e-9);
  }
});
test('cri bag: 10 kg, 50 mcg/kg/min, 20 mL/hr, 500 mL bag, 20 mg/mL stock', () => {
  const r = calcCriBag({
    weight: { value: 10, unit: 'kg' }, doseRate: 50, unit: 'mcg/kg/min',
    fluidRateMlPerHour: 20, bagVolumeMl: 500, stockConcentrationMgPerMl: 20,
  });
  const v = value(r);
  near(v.mgPerHour, 30);
  near(v.mgToAdd, 750);
  near(v.stockMlToAdd, 37.5);
  near(v.finalConcentrationMgPerMl, 1.3953488372093024);
  // 6.98% below target: the displacement must be flagged, with the fix.
  assert.match((r as any).warnings[0], /Withdraw 37\.5 mL/);
});
test('cri bag: a negligible displacement does not warn', () => {
  const r = calcCriBag({
    weight: { value: 1, unit: 'kg' }, doseRate: 1, unit: 'mg/kg/hr',
    fluidRateMlPerHour: 10, bagVolumeMl: 500, stockConcentrationMgPerMl: 100,
  });
  assert.deepEqual((r as any).warnings, []);
});

/* ---------------------------- dextrose ---------------------------- */
test('dextrose: 500 mL to 5% from 50% -> add 55.56 mL, or replace 50 mL', () => {
  const v = value(calcDextrose({ bagVolumeMl: 500, targetPct: 5, stockPct: 50 }));
  near(v.addMl, 55.55555555555556);
  near(v.addFinalVolumeMl, 555.5555555555555);
  near(v.replaceMl, 50);
});
test('dextrose: the "add" result really is the target concentration', () => {
  // grams of dextrose / final volume, computed from first principles
  const v = value(calcDextrose({ bagVolumeMl: 1000, targetPct: 2.5, stockPct: 50 }));
  near(((v.addMl * 0.5) / v.addFinalVolumeMl) * 100, 2.5, 1e-9);
});
test('dextrose: target at or above stock refuses', () => {
  assert.match(reason(calcDextrose({ bagVolumeMl: 500, targetPct: 50, stockPct: 50 })), /lower than the stock/);
});

/* ---------------------------- transfusion ------------------------- */
test('transfusion: 2 kg, 85 mL/kg, PCV 15 -> 25, donor 45 -> 37.78 mL', () => {
  near(value(calcTransfusion({ weight: { value: 2, unit: 'kg' }, bloodVolumeMlPerKg: 85, targetPcv: 25, currentPcv: 15, donorPcv: 45 })), 37.77777777777778);
});
test('transfusion: blood volume is required -- there is no default', () => {
  assert.match(reason(calcTransfusion({ weight: { value: 2, unit: 'kg' }, targetPcv: 25, currentPcv: 15, donorPcv: 45 })), /blood volume/);
});
test('transfusion: impossible PCV combinations refuse', () => {
  const base = { weight: { value: 2, unit: 'kg' as const }, bloodVolumeMlPerKg: 85 };
  assert.match(reason(calcTransfusion({ ...base, targetPcv: 15, currentPcv: 20, donorPcv: 45 })), /higher than the current/);
  assert.match(reason(calcTransfusion({ ...base, targetPcv: 50, currentPcv: 15, donorPcv: 45 })), /donor PCV must be higher/);
  assert.match(reason(calcTransfusion({ ...base, targetPcv: 25, currentPcv: 15, donorPcv: 120 })), /cannot exceed 100/);
});

/* ------------------------- blood sampling ------------------------- */
test('blood sample: 1% of body weight -- 400 g -> 4 mL', () => {
  near(value(calcBloodSample({ weight: { value: 400, unit: 'g' } })).maxDrawMl, 4);
});
test('blood sample: 2.5 kg -> 25 mL; with blood volume 8% -> 200 mL total', () => {
  const v = value(calcBloodSample({ weight: { value: 2.5, unit: 'kg' }, bloodVolumePctBodyWeight: 8 }));
  near(v.maxDrawMl, 25);
  near(v.totalBloodVolumeMl!, 200);
});

/* ---------------------------- allometric -------------------------- */
test('energy: passerine 30 g -> 9.2989 kcal/day', () => {
  near(value(calcEnergy({ weight: { value: 30, unit: 'g' }, group: 'passerine' })).mecKcalPerDay, 9.2988801727015, 1e-9);
});
test('energy: placental 10 kg -> 393.64; reptile 2 kg -> 16.818', () => {
  near(value(calcEnergy({ weight: { value: 10, unit: 'kg' }, group: 'placental' })).mecKcalPerDay, 393.6389276332444, 1e-9);
  near(value(calcEnergy({ weight: { value: 2, unit: 'kg' }, group: 'reptile_30c' })).mecKcalPerDay, 16.81792830507429, 1e-9);
});
test('scaling: 10 mg/kg in a 10 kg placental -> 0.4 kg non-passerine = 24.916 mg/kg', () => {
  const r = calcDoseScaling({
    referenceWeight: { value: 10, unit: 'kg' }, referenceGroup: 'placental', referenceDoseMgPerKg: 10,
    targetWeight: { value: 400, unit: 'g' }, targetGroup: 'non_passerine',
  });
  const v = value(r);
  near(v.scaledDoseMgPerKg, 24.916186034997658, 1e-9);
  near(v.frequencyMultiplier, 2.4916186034997656, 1e-9);
  // An extrapolation must always say so.
  assert.match((r as any).warnings.join(' '), /not a published dose/);
  assert.match((r as any).warnings.join(' '), /ONE adjustment, not both/);
});

/* ------------------------------ units ----------------------------- */
test('units: 1 lb = 453.59237 g exactly; 1 oz = 28.349523125 g', () => {
  near(value(convertMass(1, 'lb', 'g')), 453.59237, 1e-12);
  near(value(convertMass(1, 'oz', 'g')), 28.349523125, 1e-12);
  near(value(convertMass(2.2, 'lb', 'kg')), 0.997903214, 1e-9);
});
test('units: 760 mmHg = 101.325 kPa', () => {
  near(value(convertPressure(760, 'mmHg', 'kPa')), 101.3250144354, 1e-9);
});
test('units: 98.6 F = 37 C; -40 is the same in both; below absolute zero refuses', () => {
  near(value(convertTemperature(98.6, 'F', 'C')), 37, 1e-9);
  near(value(convertTemperature(-40, 'C', 'F')), -40, 1e-9);
  assert.match(reason(convertTemperature(-300, 'C', 'F')), /absolute zero/);
});
test('units: negative weight refuses; negative temperature does not', () => {
  assert.equal(convertMass(-1, 'g', 'kg').ok, false);
  assert.equal(convertTemperature(-5, 'C', 'F').ok, true);
});
