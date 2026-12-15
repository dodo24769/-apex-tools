import type { CalcResult, WeightInput } from '@/types';

import { MIN_MEASURABLE_ML, firstProblem, formatFigure as f, ok, refuse, toGrams } from './core.ts';

export interface DoseVolume {
  totalMg: number;
  volumeMl: number;
}

/**
 * Volume to draw up: weight x dose rate, divided by concentration.
 *
 * Takes every value as an argument; there is no default dose or concentration
 * anywhere in this function.
 */
export function calcDoseVolume(input: {
  weight?: WeightInput;
  doseMgPerKg?: number;
  concentrationMgPerMl?: number;
}): CalcResult<DoseVolume> {
  const problem = firstProblem([
    ['the patient weight', input.weight?.value, 'positive'],
    ['the dose rate', input.doseMgPerKg, 'positive'],
    ['the concentration', input.concentrationMgPerMl, 'positive'],
  ]);
  if (problem) return refuse(problem);

  const kg = toGrams(input.weight!) / 1000;
  const totalMg = kg * input.doseMgPerKg!;
  const volumeMl = totalMg / input.concentrationMgPerMl!;

  const warnings: string[] = [];
  if (volumeMl < MIN_MEASURABLE_ML) {
    warnings.push(
      `${f(volumeMl)} mL is below what a 1 mL syringe measures reliably. Dilute the drug and recalculate.`,
    );
  }

  return ok({ totalMg, volumeMl }, 'mL', [
    `${f(kg)} kg × ${f(input.doseMgPerKg!)} mg/kg = ${f(totalMg)} mg`,
    `${f(totalMg)} mg ÷ ${f(input.concentrationMgPerMl!)} mg/mL = ${f(volumeMl)} mL`,
  ], warnings);
}
