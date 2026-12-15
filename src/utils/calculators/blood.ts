import type { CalcResult, WeightInput } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse, toGrams } from './core.ts';

/**
 * Whole blood volume to raise PCV:
 *
 *   Volume = weight (kg) x blood volume (mL/kg) x (target PCV - current PCV) / donor PCV
 *
 * Blood volume is REQUIRED and has no default. The commonly quoted 85 mL/kg is
 * a canine figure; blood volume varies substantially between taxa, and a
 * silently assumed value would make the result wrong for most exotic patients.
 */
export function calcTransfusion(input: {
  weight?: WeightInput;
  bloodVolumeMlPerKg?: number;
  targetPcv?: number;
  currentPcv?: number;
  donorPcv?: number;
}): CalcResult<number> {
  const problem = firstProblem([
    ['the recipient weight', input.weight?.value, 'positive'],
    ['the blood volume (mL/kg) for this species', input.bloodVolumeMlPerKg, 'positive'],
    ['the target PCV', input.targetPcv, 'positive'],
    ['the current PCV', input.currentPcv, 'nonNegative'],
    ['the donor PCV', input.donorPcv, 'positive'],
  ]);
  if (problem) return refuse(problem);

  const { targetPcv: target, currentPcv: current, donorPcv: donor } = input as Required<typeof input>;
  if ([target, current, donor].some((p) => p > 100)) return refuse('PCV values are percentages and cannot exceed 100.');
  if (target <= current) return refuse('The target PCV must be higher than the current PCV.');
  if (donor <= target) return refuse('The donor PCV must be higher than the target PCV.');

  const kg = toGrams(input.weight!) / 1000;
  const bv = input.bloodVolumeMlPerKg!;
  const volume = (kg * bv * (target - current)) / donor;
  const patientBloodVolume = kg * bv;

  const warnings: string[] = [];
  if (volume > patientBloodVolume) {
    warnings.push(
      `${f(volume)} mL is more than this patient's estimated total blood volume of ${f(patientBloodVolume)} mL.`,
    );
  }

  return ok(volume, 'mL', [
    `${f(kg)} kg × ${f(bv)} mL/kg = ${f(patientBloodVolume)} mL blood volume`,
    `× (${f(target)} − ${f(current)}) ÷ ${f(donor)} = ${f(volume)} mL`,
  ], warnings);
}

export interface BloodSample {
  maxDrawMl: number;
  totalBloodVolumeMl?: number;
}

/**
 * Maximum single diagnostic draw, at 1% of body weight: grams of patient to
 * millilitres of blood.
 *
 * Total circulating blood volume is optional and needs its own species
 * figure, as a percentage of body weight; it is shown for context and does not
 * change the draw limit.
 */
export function calcBloodSample(input: {
  weight?: WeightInput;
  bloodVolumePctBodyWeight?: number;
}): CalcResult<BloodSample> {
  const problem = firstProblem([['the patient weight', input.weight?.value, 'positive']]);
  if (problem) return refuse(problem);

  const grams = toGrams(input.weight!);
  const maxDrawMl = grams * 0.01;
  const steps = [`1% of ${f(grams)} g = ${f(maxDrawMl)} mL maximum draw`];

  let totalBloodVolumeMl: number | undefined;
  const pct = input.bloodVolumePctBodyWeight;
  if (pct !== undefined) {
    if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) {
      return refuse('Blood volume must be a percentage of body weight between 0 and 100.');
    }
    totalBloodVolumeMl = grams * (pct / 100);
    steps.push(`Total blood volume = ${f(grams)} g × ${f(pct)}% = ${f(totalBloodVolumeMl)} mL`);
    steps.push(`The draw is ${f((maxDrawMl / totalBloodVolumeMl) * 100)}% of that volume`);
  }

  return ok({ maxDrawMl, totalBloodVolumeMl }, 'mL', steps, [
    'This limit is for a healthy patient. Take less from an anaemic, hypovolaemic or debilitated animal.',
  ]);
}
