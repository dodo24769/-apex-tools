import type { CalcResult, WeightInput } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse, toGrams } from './core.ts';

/**
 * K factors for minimum energy cost, as specified for ApexRx:
 *
 *   MEC (kcal/day) = K x (weight in kg)^0.75
 *   SMR (kcal/kg/day) = MEC / weight = K x (weight in kg)^-0.25
 *
 * The reptile factor applies at 30 °C; ectotherm metabolism falls steeply
 * below a preferred body temperature.
 */
export const METABOLIC_GROUPS = [
  { id: 'passerine', label: 'Passerine birds', k: 129 },
  { id: 'non_passerine', label: 'Non-passerine birds', k: 78 },
  { id: 'placental', label: 'Placental mammals', k: 70 },
  { id: 'marsupial', label: 'Marsupials', k: 49 },
  { id: 'reptile_30c', label: 'Reptiles at 30 °C', k: 10 },
] as const;
export type MetabolicGroup = (typeof METABOLIC_GROUPS)[number]['id'];

const K = Object.fromEntries(METABOLIC_GROUPS.map((g) => [g.id, g.k])) as Record<MetabolicGroup, number>;
const LABEL = Object.fromEntries(METABOLIC_GROUPS.map((g) => [g.id, g.label])) as Record<MetabolicGroup, string>;

export interface Energy {
  mecKcalPerDay: number;
  smrKcalPerKgDay: number;
}

export function calcEnergy(input: { weight?: WeightInput; group?: MetabolicGroup }): CalcResult<Energy> {
  const problem = firstProblem([['the patient weight', input.weight?.value, 'positive']]);
  if (problem) return refuse(problem);
  if (!input.group) return refuse('Choose the animal group.');

  const kg = toGrams(input.weight!) / 1000;
  const k = K[input.group];
  const mec = k * Math.pow(kg, 0.75);
  const smr = mec / kg;

  return ok({ mecKcalPerDay: mec, smrKcalPerKgDay: smr }, 'kcal/day', [
    `${LABEL[input.group]}: K = ${k}`,
    `MEC = ${k} × ${f(kg)}^0.75 = ${f(mec)} kcal/day`,
    `SMR = ${f(mec)} ÷ ${f(kg)} kg = ${f(smr)} kcal/kg/day`,
  ]);
}

export interface DoseScaling {
  scaledDoseMgPerKg: number;
  /** How many times more often to dose, from the same SMR ratio. */
  frequencyMultiplier: number;
}

/**
 * Extrapolates a per-kg dose between species by specific metabolic rate:
 *
 *   dose_target = dose_reference x SMR_target / SMR_reference
 *
 * This is a starting estimate from a model, not a validated dose, and the
 * result always says so. It assumes the drug is cleared in proportion to
 * metabolic rate, which is not true of every drug.
 */
export function calcDoseScaling(input: {
  referenceWeight?: WeightInput;
  referenceGroup?: MetabolicGroup;
  referenceDoseMgPerKg?: number;
  targetWeight?: WeightInput;
  targetGroup?: MetabolicGroup;
}): CalcResult<DoseScaling> {
  const problem = firstProblem([
    ['the reference species weight', input.referenceWeight?.value, 'positive'],
    ['the reference dose', input.referenceDoseMgPerKg, 'positive'],
    ['the patient weight', input.targetWeight?.value, 'positive'],
  ]);
  if (problem) return refuse(problem);
  if (!input.referenceGroup) return refuse('Choose the reference animal group.');
  if (!input.targetGroup) return refuse("Choose the patient's animal group.");

  const kgRef = toGrams(input.referenceWeight!) / 1000;
  const kgTgt = toGrams(input.targetWeight!) / 1000;
  const smrRef = K[input.referenceGroup] * Math.pow(kgRef, -0.25);
  const smrTgt = K[input.targetGroup] * Math.pow(kgTgt, -0.25);
  const ratio = smrTgt / smrRef;
  const scaled = input.referenceDoseMgPerKg! * ratio;

  return ok(
    { scaledDoseMgPerKg: scaled, frequencyMultiplier: ratio },
    'mg/kg',
    [
      `Reference SMR = ${K[input.referenceGroup]} × ${f(kgRef)}^−0.25 = ${f(smrRef)}`,
      `Patient SMR = ${K[input.targetGroup]} × ${f(kgTgt)}^−0.25 = ${f(smrTgt)}`,
      `Ratio = ${f(smrTgt)} ÷ ${f(smrRef)} = ${f(ratio)}`,
      `${f(input.referenceDoseMgPerKg!)} mg/kg × ${f(ratio)} = ${f(scaled)} mg/kg`,
    ],
    [
      'Use ONE adjustment, not both: either the scaled dose at the reference interval, or the reference dose more often. Applying both multiplies the exposure by the ratio twice.',
      'An extrapolation from a metabolic model, not a published dose. Prefer a dose studied in the species where one exists.',
      'It assumes clearance scales with metabolic rate, which does not hold for every drug.',
    ],
  );
}
