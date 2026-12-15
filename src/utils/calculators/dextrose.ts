import type { CalcResult } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse } from './core.ts';

export interface DextroseAdmixture {
  /** Add stock straight to the bag; the bag volume grows. */
  addMl: number;
  addFinalVolumeMl: number;
  /** Withdraw this much fluid first, then add the same volume of stock. */
  replaceMl: number;
}

/**
 * Volume of dextrose stock to bring a bag to a target percentage.
 * Assumes the base fluid contains no dextrose -- stated in the result.
 *
 *   Add to the bag:        x = V * t / (S - t)
 *   Withdraw, then add:    x = V * t / S
 */
export function calcDextrose(input: {
  bagVolumeMl?: number;
  targetPct?: number;
  stockPct?: number;
}): CalcResult<DextroseAdmixture> {
  const problem = firstProblem([
    ['the bag volume', input.bagVolumeMl, 'positive'],
    ['the target percentage', input.targetPct, 'positive'],
    ['the stock percentage', input.stockPct, 'positive'],
  ]);
  if (problem) return refuse(problem);

  const v = input.bagVolumeMl!;
  const t = input.targetPct!;
  const s = input.stockPct!;
  if (s > 100) return refuse('The stock percentage cannot exceed 100%.');
  if (t >= s) return refuse('The target percentage must be lower than the stock percentage.');

  const addMl = (v * t) / (s - t);
  const replaceMl = (v * t) / s;

  return ok(
    { addMl, addFinalVolumeMl: v + addMl, replaceMl },
    'mL',
    [
      `Add to the bag: ${f(v)} × ${f(t)} ÷ (${f(s)} − ${f(t)}) = ${f(addMl)} mL, making ${f(v + addMl)} mL at ${f(t)}%`,
      `Or withdraw ${f(replaceMl)} mL first, then add ${f(replaceMl)} mL: ${f(v)} × ${f(t)} ÷ ${f(s)} = ${f(replaceMl)} mL`,
    ],
    ['Assumes the base fluid contains no dextrose.'],
  );
}
