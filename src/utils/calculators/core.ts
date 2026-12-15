import type { CalcResult, WeightInput } from '@/types';

/**
 * Shared pieces for every calculator.
 *
 * This folder imports nothing at runtime from the app -- only types, which are
 * erased -- so each calculator runs in plain Node for testing. Relative imports
 * carry an explicit `.ts` extension for the same reason.
 */

export function ok<T>(value: T, unit: string, steps: string[], warnings: string[] = []): CalcResult<T> {
  return { ok: true, value, unit, steps, warnings };
}

export function refuse<T = never>(reason: string): CalcResult<T> {
  return { ok: false, reason };
}

/**
 * Parses a number as typed. Accepts a decimal comma ("0,5"), because iOS and
 * Android number pads in much of Europe produce one, and a clinician's "0,5"
 * silently becoming 5 -- or nothing -- is a tenfold error. Returns undefined
 * for anything that is not exactly one number: "", "1.2.3", "5 mg", "1,5,0".
 */
export function parseNumber(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const t = text.trim().replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export const GRAMS_PER = { g: 1, kg: 1000 } as const;

export function toGrams(w: WeightInput): number {
  return w.value * GRAMS_PER[w.unit];
}

/**
 * The first problem with a set of inputs, or null. Every check reads as the
 * reason a clinician sees in place of a figure, naming the field to fix.
 */
export function firstProblem(
  checks: readonly [label: string, value: number | undefined, rule: 'positive' | 'nonNegative'][],
): string | null {
  for (const [label, v, rule] of checks) {
    if (v === undefined || !Number.isFinite(v)) return `Enter ${label}.`;
    if (rule === 'positive' && v <= 0) return `${capitalise(label)} must be more than zero.`;
    if (rule === 'nonNegative' && v < 0) return `${capitalise(label)} cannot be negative.`;
  }
  return null;
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Formats a calculated figure for display. Precision follows magnitude, so a
 * small patient's 0.07 mL is not rounded to 0.1 and a 555.6 mL bag is not shown
 * to three decimal places. Never produces "-0", "NaN" or exponent notation.
 */
export function formatFigure(n: number): string {
  if (!Number.isFinite(n)) return '-';
  const a = Math.abs(n);
  if (a === 0) return '0';
  let s: string;
  if (a < 0.01) s = n.toPrecision(2);
  else if (a < 1) s = String(Math.round(n * 1000) / 1000);
  else if (a < 10) s = String(Math.round(n * 100) / 100);
  else if (a < 100) s = String(Math.round(n * 10) / 10);
  else s = String(Math.round(n));
  if (/e/i.test(s)) s = Number(s).toFixed(10).replace(/0+$/, '');
  return s === '-0' ? '0' : s;
}

/**
 * Smallest volume a standard 1 mL syringe measures with any confidence. Below
 * this the drawn volume is a guess, so calculators warn and suggest diluting.
 */
export const MIN_MEASURABLE_ML = 0.02;
