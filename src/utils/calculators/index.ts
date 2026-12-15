/**
 * Pure calculation functions. No React, no storage, no clinical constants.
 *
 * Contract for every function in this folder:
 *   - returns `CalcResult` from `@/types` -- never a bare number
 *   - takes every clinical parameter as an argument (a blood volume, a dose
 *     rate, a stock concentration); nothing species-specific is hardcoded
 *   - refuses, with a reason naming the field, on missing or invalid input
 *     instead of returning 0 or NaN
 *   - shows its working in `steps`, so every figure can be checked by hand
 *   - is tested against hand-worked values written as literals, never against
 *     the expression it evaluates (see calculators.test.ts)
 *
 * The one set of fixed factors is the metabolic K values in allometric.ts,
 * specified for the app, and the physical unit definitions in units.ts.
 */
export * from './allometric.ts';
export * from './blood.ts';
export * from './core.ts';
export * from './cri.ts';
export * from './dextrose.ts';
export * from './dilution.ts';
export * from './dose.ts';
export * from './fluids.ts';
export * from './formularyDose.ts';
export * from './units.ts';
export * from './drawUp.ts';
