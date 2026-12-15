import { MIN_MEASURABLE_ML } from './core.ts';

/**
 * Draw-up volume: a calculated dose amount divided by the strength of the
 * product in hand. This is the step where tenfold errors happen at the bench,
 * so the conversion is explicit and refuses anything it cannot do exactly.
 *
 *   mass doses    mg, μg, g         with a strength in mg/mL, μg/mL or g/mL
 *   unit doses    IU, U             with a strength in IU/mL or U/mL
 *   rates         mg/min, mg/h ...  give mL/min, mL/h: the time unit carries through
 *
 * A mass dose never converts against a unit strength (or the reverse), and a
 * dose already in mL has nothing to convert.
 */

export const STRENGTH_UNITS = ['mg/mL', 'μg/mL', 'g/mL', 'IU/mL', 'U/mL'] as const;
export type StrengthUnit = (typeof STRENGTH_UNITS)[number];

export interface DrugStrength {
  id: string;
  value: number;
  unit: StrengthUnit;
}

/** Micrograms per mass unit. */
const MASS_UG: Record<string, number> = { g: 1_000_000, mg: 1000, μg: 1 };
/** IU and U are both "units" on veterinary labels (insulin: U/mL for U/kg doses). */
const UNITS = new Set(['IU', 'U']);

export interface DrawUp {
  lo: number;
  hi?: number;
  /** "mL", or "mL/min" etc. for a rate. */
  unit: string;
  /** True when the smallest volume is below what a 1 mL syringe measures. */
  tooSmall: boolean;
}

/** `amountUnit` as shown on a calculated amount, e.g. "mg", "μg/min", "IU". */
export function drawUpVolume(
  amount: { lo: number; hi?: number; unit: string },
  strength: Pick<DrugStrength, 'value' | 'unit'>,
): DrawUp | null {
  if (!(strength.value > 0) || !Number.isFinite(strength.value)) return null;
  const [doseUnit, per] = amount.unit.split('/');
  const strengthUnit = strength.unit.replace('/mL', '');

  let factor: number | undefined; // mL per one dose unit
  if (doseUnit in MASS_UG && strengthUnit in MASS_UG) {
    factor = MASS_UG[doseUnit] / (strength.value * MASS_UG[strengthUnit]);
  } else if (UNITS.has(doseUnit) && UNITS.has(strengthUnit)) {
    factor = 1 / strength.value;
  }
  if (factor === undefined) return null;

  const lo = amount.lo * factor;
  const hi = amount.hi != null ? amount.hi * factor : undefined;
  if (!Number.isFinite(lo) || (hi !== undefined && !Number.isFinite(hi))) return null;
  // A rate is a pump setting, not a syringe draw: no measurability warning.
  return { lo, ...(hi !== undefined ? { hi } : {}), unit: per ? `mL/${per}` : 'mL', tooSmall: !per && lo < MIN_MEASURABLE_ML - 1e-9 };
}

/** Which strength units can serve a dose unit, for offering the right choices. */
export function compatibleStrengthUnits(amountUnit: string): StrengthUnit[] {
  const doseUnit = amountUnit.split('/')[0];
  if (doseUnit in MASS_UG) return ['mg/mL', 'μg/mL', 'g/mL'];
  if (UNITS.has(doseUnit)) return ['IU/mL', 'U/mL'];
  return [];
}

export const strengthLabel = (s: Pick<DrugStrength, 'value' | 'unit'>) => `${s.value} ${s.unit}`;
