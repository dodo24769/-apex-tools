import type { CalcResult, WeightInput } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse, toGrams } from './core.ts';

export interface FluidPlan {
  deficitMl: number;
  maintenanceMlPerDay: number;
  /** Hourly rate over the deficit-replacement period. */
  mlPerHour: number;
  /** Hourly rate once the deficit is replaced: maintenance plus losses only. */
  mlPerHourAfterDeficit: number;
}

/**
 * Maintenance + dehydration deficit + ongoing losses, as an hourly rate.
 *
 *   Deficit (mL) = body weight (g) x (% dehydration / 100)
 *
 * The maintenance rate is an input, not a constant: it differs between taxa,
 * and the clinician chooses it.
 */
export function calcFluidPlan(input: {
  weight?: WeightInput;
  maintenanceMlPerKgDay?: number;
  dehydrationPct?: number;
  replaceOverHours?: number;
  ongoingLossesMlPerDay?: number;
}): CalcResult<FluidPlan> {
  const problem = firstProblem([
    ['the patient weight', input.weight?.value, 'positive'],
    ['the maintenance rate', input.maintenanceMlPerKgDay, 'positive'],
    ['the dehydration percentage', input.dehydrationPct, 'nonNegative'],
    ['ongoing losses (0 if none)', input.ongoingLossesMlPerDay, 'nonNegative'],
  ]);
  if (problem) return refuse(problem);

  const pct = input.dehydrationPct!;
  if (pct >= 100) return refuse('Dehydration must be less than 100%.');

  const grams = toGrams(input.weight!);
  const kg = grams / 1000;
  const deficitMl = grams * (pct / 100);
  const maintenanceMlPerDay = kg * input.maintenanceMlPerKgDay!;
  const losses = input.ongoingLossesMlPerDay!;
  const base = maintenanceMlPerDay / 24 + losses / 24;

  // A deficit needs a period to replace it over; no deficit needs none.
  let hours = input.replaceOverHours;
  if (deficitMl > 0) {
    if (hours === undefined || !Number.isFinite(hours)) return refuse('Enter the hours to replace the deficit over.');
    if (hours <= 0) return refuse('The replacement period must be more than zero hours.');
  } else {
    hours = undefined;
  }

  const deficitPerHour = hours ? deficitMl / hours : 0;
  const mlPerHour = base + deficitPerHour;

  const steps = [
    `Deficit = ${f(grams)} g × ${f(pct)}% = ${f(deficitMl)} mL`,
    `Maintenance = ${f(kg)} kg × ${f(input.maintenanceMlPerKgDay!)} mL/kg/day = ${f(maintenanceMlPerDay)} mL/day`,
    `Maintenance per hour = ${f(maintenanceMlPerDay)} ÷ 24 = ${f(maintenanceMlPerDay / 24)} mL/hr`,
  ];
  if (losses > 0) steps.push(`Losses per hour = ${f(losses)} ÷ 24 = ${f(losses / 24)} mL/hr`);
  if (hours) steps.push(`Deficit per hour = ${f(deficitMl)} ÷ ${f(hours)} h = ${f(deficitPerHour)} mL/hr`);
  steps.push(`Total = ${f(mlPerHour)} mL/hr`);
  if (hours) steps.push(`After ${f(hours)} h, drop to ${f(base)} mL/hr (maintenance and losses only)`);

  return ok({ deficitMl, maintenanceMlPerDay, mlPerHour, mlPerHourAfterDeficit: base }, 'mL/hr', steps);
}

export const GIVING_SET_FACTORS = [10, 15, 20, 60] as const;
export type GivingSetFactor = (typeof GIVING_SET_FACTORS)[number];

export interface DripRate {
  dropsPerMinute: number;
  secondsPerDrop: number;
}

/** mL/hr to drops per minute for a giving set of a given drop factor. */
export function calcDripRate(input: { mlPerHour?: number; dropFactor?: GivingSetFactor }): CalcResult<DripRate> {
  const problem = firstProblem([['the rate in mL/hr', input.mlPerHour, 'positive']]);
  if (problem) return refuse(problem);
  if (!input.dropFactor || !GIVING_SET_FACTORS.includes(input.dropFactor)) {
    return refuse('Choose the giving set drop factor.');
  }

  const dropsPerMinute = (input.mlPerHour! * input.dropFactor) / 60;
  const secondsPerDrop = 60 / dropsPerMinute;

  return ok({ dropsPerMinute, secondsPerDrop }, 'drops/min', [
    `${f(input.mlPerHour!)} mL/hr × ${input.dropFactor} drops/mL ÷ 60 = ${f(dropsPerMinute)} drops/min`,
    `One drop every ${f(secondsPerDrop)} s`,
  ]);
}
