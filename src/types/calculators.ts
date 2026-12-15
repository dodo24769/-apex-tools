/**
 * Every calculator in `src/utils/calculators/` returns this.
 *
 * A calculator cannot return a bare number. It either produces a value with
 * its unit and the working that got there, or it refuses with a reason the UI
 * shows in place of a figure. This is the "no weight, no number" rule made
 * structural: a missing input, a unit mismatch or an out-of-range result is a
 * refusal, never a zero, a NaN or a best guess.
 */
export type CalcResult<T = number> =
  | {
      ok: true;
      value: T;
      unit: string;
      /** Human-readable working, shown on tap so any figure can be checked. */
      steps: string[];
      /** Non-blocking cautions, e.g. "exceeds the usual maximum". */
      warnings: string[];
    }
  | {
      ok: false;
      reason: string;
    };

export type WeightUnit = 'g' | 'kg';

/** A weight as entered, before normalisation to grams. */
export interface WeightInput {
  value: number;
  unit: WeightUnit;
}
