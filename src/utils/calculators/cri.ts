import type { CalcResult, WeightInput } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse, toGrams } from './core.ts';

export const DOSE_RATE_UNITS = ['mcg/kg/min', 'mcg/kg/hr', 'mg/kg/min', 'mg/kg/hr'] as const;
export type DoseRateUnit = (typeof DOSE_RATE_UNITS)[number];

/**
 * Factor converting a dose rate in `unit` to mg/kg/hr. Written out rather than
 * derived so each one can be checked by eye:
 *   mcg/kg/min -> x60 min/hr, /1000 mcg/mg
 */
const TO_MG_PER_KG_HR: Record<DoseRateUnit, number> = {
  'mcg/kg/min': 60 / 1000,
  'mcg/kg/hr': 1 / 1000,
  'mg/kg/min': 60,
  'mg/kg/hr': 1,
};

function mgPerHour(kg: number, rate: number, unit: DoseRateUnit) {
  return kg * rate * TO_MG_PER_KG_HR[unit];
}

export interface SyringePump {
  mgPerHour: number;
  mlPerHour: number;
}

/** Syringe driver: undiluted drug at a known concentration, as mL/hr. */
export function calcCriSyringe(input: {
  weight?: WeightInput;
  doseRate?: number;
  unit?: DoseRateUnit;
  concentrationMgPerMl?: number;
}): CalcResult<SyringePump> {
  const problem = firstProblem([
    ['the patient weight', input.weight?.value, 'positive'],
    ['the dose rate', input.doseRate, 'positive'],
    ['the drug concentration', input.concentrationMgPerMl, 'positive'],
  ]);
  if (problem) return refuse(problem);
  if (!input.unit) return refuse('Choose the dose rate unit.');

  const kg = toGrams(input.weight!) / 1000;
  const mgHr = mgPerHour(kg, input.doseRate!, input.unit);
  const mlHr = mgHr / input.concentrationMgPerMl!;

  return ok({ mgPerHour: mgHr, mlPerHour: mlHr }, 'mL/hr', [
    `${f(input.doseRate!)} ${input.unit} × ${f(kg)} kg = ${f(mgHr)} mg/hr`,
    `${f(mgHr)} mg/hr ÷ ${f(input.concentrationMgPerMl!)} mg/mL = ${f(mlHr)} mL/hr`,
  ]);
}

export interface BagAdmixture {
  mgPerHour: number;
  mgToAdd: number;
  stockMlToAdd: number;
  finalConcentrationMgPerMl: number;
}

/**
 * Drug added to a fluid bag so the fluid rate delivers the dose rate.
 *
 * The drug volume added dilutes the bag. Rather than ignore that, this returns
 * the true final concentration and warns when the difference matters -- or the
 * clinician can withdraw the same volume of fluid first, which removes it.
 */
export function calcCriBag(input: {
  weight?: WeightInput;
  doseRate?: number;
  unit?: DoseRateUnit;
  fluidRateMlPerHour?: number;
  bagVolumeMl?: number;
  stockConcentrationMgPerMl?: number;
}): CalcResult<BagAdmixture> {
  const problem = firstProblem([
    ['the patient weight', input.weight?.value, 'positive'],
    ['the dose rate', input.doseRate, 'positive'],
    ['the fluid rate', input.fluidRateMlPerHour, 'positive'],
    ['the bag volume', input.bagVolumeMl, 'positive'],
    ['the stock concentration', input.stockConcentrationMgPerMl, 'positive'],
  ]);
  if (problem) return refuse(problem);
  if (!input.unit) return refuse('Choose the dose rate unit.');

  const kg = toGrams(input.weight!) / 1000;
  const mgHr = mgPerHour(kg, input.doseRate!, input.unit);
  const neededConc = mgHr / input.fluidRateMlPerHour!;
  const mgToAdd = neededConc * input.bagVolumeMl!;
  const stockMlToAdd = mgToAdd / input.stockConcentrationMgPerMl!;
  const finalVolume = input.bagVolumeMl! + stockMlToAdd;
  const finalConc = mgToAdd / finalVolume;

  const warnings: string[] = [];
  const shortfallPct = ((neededConc - finalConc) / neededConc) * 100;
  if (shortfallPct >= 2) {
    warnings.push(
      `Adding ${f(stockMlToAdd)} mL dilutes the bag to ${f(finalConc)} mg/mL, ${f(shortfallPct)}% below target. ` +
        `Withdraw ${f(stockMlToAdd)} mL of fluid from the bag before adding the drug.`,
    );
  }
  if (stockMlToAdd >= input.bagVolumeMl!) {
    return refuse('The stock volume needed is larger than the bag. Use a more concentrated stock or a higher fluid rate.');
  }

  return ok(
    { mgPerHour: mgHr, mgToAdd, stockMlToAdd, finalConcentrationMgPerMl: finalConc },
    'mg',
    [
      `${f(input.doseRate!)} ${input.unit} × ${f(kg)} kg = ${f(mgHr)} mg/hr`,
      `${f(mgHr)} mg/hr ÷ ${f(input.fluidRateMlPerHour!)} mL/hr = ${f(neededConc)} mg/mL needed`,
      `${f(neededConc)} mg/mL × ${f(input.bagVolumeMl!)} mL = ${f(mgToAdd)} mg to add`,
      `${f(mgToAdd)} mg ÷ ${f(input.stockConcentrationMgPerMl!)} mg/mL = ${f(stockMlToAdd)} mL of stock`,
    ],
    warnings,
  );
}
