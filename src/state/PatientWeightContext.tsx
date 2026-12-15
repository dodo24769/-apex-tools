import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { WeightInput, WeightUnit } from '@/types';
import { parseNumber } from '@/utils/calculators';

/**
 * The patient weight, shared by every calculator in the Tools tab so it is
 * entered once, not re-typed per tool. Held as the raw text plus unit -- the
 * same way the field shows it -- and parsed on read.
 *
 * Deliberately NOT persisted: a weight left over from the previous patient
 * is exactly the kind of stale input that produces a confident wrong dose.
 * It lasts for the app session and starts empty.
 */
interface PatientWeightValue {
  text: string;
  unit: WeightUnit;
  setText: (t: string) => void;
  setUnit: (u: WeightUnit) => void;
  /** Parsed weight, or undefined while the field is empty or invalid. */
  weight: WeightInput | undefined;
  clear: () => void;
}

const Ctx = createContext<PatientWeightValue | null>(null);

export function PatientWeightProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  const [unit, setUnit] = useState<WeightUnit>('g');

  const value = useMemo<PatientWeightValue>(() => {
    const n = parseNumber(text);
    return {
      text,
      unit,
      setText,
      setUnit,
      weight: n === undefined ? undefined : { value: n, unit },
      clear: () => setText(''),
    };
  }, [text, unit]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePatientWeight(): PatientWeightValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePatientWeight must be used inside <PatientWeightProvider>.');
  return ctx;
}
