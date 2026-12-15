import type { CalcResult } from '@/types';

import { formatFigure as f, ok, refuse } from './core.ts';

/**
 * Physical unit conversions. Every factor here is an exact definition or an
 * internationally defined constant -- none is clinical, and none is
 * species-specific. Clinical chemistry (mg/dL <-> mmol/L) is deliberately
 * absent: each analyte needs its own molar mass, and a generic factor applied
 * to the wrong analyte is a silent error.
 */

/** Grams per unit. 1 lb is defined as exactly 453.59237 g. */
export const MASS = { g: 1, kg: 1000, lb: 453.59237, oz: 453.59237 / 16 } as const;
export type MassUnit = keyof typeof MASS;

/** Millilitres per unit. */
export const VOLUME = { mL: 1, L: 1000 } as const;
export type VolumeUnit = keyof typeof VOLUME;

/** Kilopascals per unit. 1 mmHg = 133.322387415 Pa; 1 cmH2O = 98.0665 Pa. */
export const PRESSURE = { kPa: 1, mmHg: 0.133322387415, cmH2O: 0.0980665 } as const;
export type PressureUnit = keyof typeof PRESSURE;

export type TemperatureUnit = 'C' | 'F';

function linear<U extends string>(table: Record<U, number>, value: number | undefined, from: U, to: U, name: string) {
  if (value === undefined || !Number.isFinite(value)) return refuse<number>(`Enter a ${name}.`);
  if (value < 0) return refuse<number>(`A ${name} cannot be negative.`);
  const out = (value * table[from]) / table[to];
  return ok(out, to, [`${f(value)} ${from} = ${f(out)} ${to}`]);
}

export const convertMass = (v: number | undefined, from: MassUnit, to: MassUnit): CalcResult<number> =>
  linear(MASS, v, from, to, 'weight');

export const convertVolume = (v: number | undefined, from: VolumeUnit, to: VolumeUnit): CalcResult<number> =>
  linear(VOLUME, v, from, to, 'volume');

export const convertPressure = (v: number | undefined, from: PressureUnit, to: PressureUnit): CalcResult<number> =>
  linear(PRESSURE, v, from, to, 'pressure');

/** Temperatures may be negative, so they do not use the linear helper. */
export function convertTemperature(
  v: number | undefined,
  from: TemperatureUnit,
  to: TemperatureUnit,
): CalcResult<number> {
  if (v === undefined || !Number.isFinite(v)) return refuse('Enter a temperature.');
  const c = from === 'C' ? v : ((v - 32) * 5) / 9;
  if (c < -273.15) return refuse('That is below absolute zero.');
  const out = to === 'C' ? c : (c * 9) / 5 + 32;
  return ok(out, `°${to}`, [`${f(v)} °${from} = ${f(out)} °${to}`]);
}
