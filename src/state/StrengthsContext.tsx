import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { DrugStrength, StrengthUnit } from '@/utils/calculators';

/**
 * The clinic's stocked product strengths, per drug: "meloxicam 1.5 mg/mL and
 * 5 mg/mL". Entered once, used by every dose card of that drug in every
 * species, so draw-up volumes appear without retyping a concentration.
 *
 * Stored on this device, not per patient: a strength is a property of the
 * pharmacy shelf. The last strength used for a drug is remembered as the
 * default, and switching is one tap on the card.
 */

interface Stored {
  byAgent: Record<string, DrugStrength[]>;
  selected: Record<string, string>;
}

const KEY = 'apex.strengths.v1';
const EMPTY: Stored = { byAgent: {}, selected: {} };

interface StrengthsValue {
  strengthsFor(agentKey: string): DrugStrength[];
  selectedFor(agentKey: string): DrugStrength | undefined;
  add(agentKey: string, value: number, unit: StrengthUnit): void;
  remove(agentKey: string, id: string): void;
  select(agentKey: string, id: string): void;
}

const Ctx = createContext<StrengthsValue | null>(null);

export function StrengthsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Stored>(EMPTY);
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const v = JSON.parse(raw) as Partial<Stored>;
          setData({ byAgent: v.byAgent ?? {}, selected: v.selected ?? {} });
        } catch {
          // A corrupt store starts empty; strengths are re-entered, never guessed.
        }
      })
      .catch(() => undefined)
      .finally(() => {
        hydrated.current = true;
      });
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => undefined);
  }, [data]);

  const add = useCallback((agentKey: string, value: number, unit: StrengthUnit) => {
    if (!(value > 0) || !Number.isFinite(value)) return;
    setData((d) => {
      const list = d.byAgent[agentKey] ?? [];
      const existing = list.find((s) => s.value === value && s.unit === unit);
      const id = existing?.id ?? `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const nextList = existing ? list : [...list, { id, value, unit }].sort((a, b) => a.unit.localeCompare(b.unit) || a.value - b.value);
      return { byAgent: { ...d.byAgent, [agentKey]: nextList }, selected: { ...d.selected, [agentKey]: id } };
    });
  }, []);

  const remove = useCallback((agentKey: string, id: string) => {
    setData((d) => {
      const list = (d.byAgent[agentKey] ?? []).filter((s) => s.id !== id);
      const selected = { ...d.selected };
      if (selected[agentKey] === id) {
        if (list[0]) selected[agentKey] = list[0].id;
        else delete selected[agentKey];
      }
      return { byAgent: { ...d.byAgent, [agentKey]: list }, selected };
    });
  }, []);

  const select = useCallback((agentKey: string, id: string) => {
    setData((d) => ({ ...d, selected: { ...d.selected, [agentKey]: id } }));
  }, []);

  const value = useMemo<StrengthsValue>(
    () => ({
      strengthsFor: (k) => data.byAgent[k] ?? [],
      selectedFor: (k) => {
        const list = data.byAgent[k] ?? [];
        return list.find((s) => s.id === data.selected[k]) ?? list[0];
      },
      add,
      remove,
      select,
    }),
    [data, add, remove, select],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStrengths(): StrengthsValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStrengths must be used inside <StrengthsProvider>.');
  return ctx;
}
