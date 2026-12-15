import type { CalcResult } from '@/types';

import { firstProblem, formatFigure as f, ok, refuse } from './core.ts';

export interface Dilution {
  stockMl: number;
  diluentMl: number;
}

/** C1V1 = C2V2: how much stock and diluent make a weaker working solution. */
export function calcDilution(input: {
  stockConcentration?: number;
  targetConcentration?: number;
  finalVolumeMl?: number;
}): CalcResult<Dilution> {
  const problem = firstProblem([
    ['the stock concentration', input.stockConcentration, 'positive'],
    ['the target concentration', input.targetConcentration, 'positive'],
    ['the final volume', input.finalVolumeMl, 'positive'],
  ]);
  if (problem) return refuse(problem);

  const c1 = input.stockConcentration!;
  const c2 = input.targetConcentration!;
  const v2 = input.finalVolumeMl!;
  // Diluting cannot make a solution stronger. Refuse rather than return a
  // negative diluent volume.
  if (c2 >= c1) return refuse('The target concentration must be lower than the stock concentration.');

  const stockMl = (c2 * v2) / c1;
  const diluentMl = v2 - stockMl;

  return ok({ stockMl, diluentMl }, 'mL', [
    `Stock volume = (${f(c2)} × ${f(v2)} mL) ÷ ${f(c1)} = ${f(stockMl)} mL`,
    `Diluent = ${f(v2)} mL − ${f(stockMl)} mL = ${f(diluentMl)} mL`,
  ]);
}
