import type { DoseComponent, FormularyDose } from '@/types';

/**
 * Calculated amounts for a formulary dose and a patient weight.
 *
 * Ported from the previous app's doseAmounts(), which enforced rules that were
 * each a live defect before they existed. The rules are unchanged; only the
 * return value is richer (numbers, not preformatted strings, so display
 * formatting stays in the presentation layer).
 *
 * Returns an EMPTY array whenever the honest answer is "no figure": no weight,
 * a feed or water concentration, a mixed preparation, or a partially parsed
 * combination. An empty array must render as no number, never as zero.
 */

export interface DoseAmount {
  /** Component label inside a combination, e.g. "K" in K/M/B; '' otherwise. */
  label: string;
  lo: number;
  hi?: number;
  unit: string;
  /** '≤' for a ceiling (a bound, or a clamped cap), '≥' for a floor, '' for a value. */
  qualifier: '' | '≤' | '≥';
  /** True when a per-dose cap clamped the scaled figure. */
  capped: boolean;
}

export function doseAmounts(dose: Pick<FormularyDose, 'components' | 'cap'>, kg: number | undefined | null): DoseAmount[] {
  if (!kg || !Number.isFinite(kg) || kg <= 0 || !dose.components?.length) return [];

  // One preparation cannot be part body weight and part feed concentration.
  // Showing only the weight components would present half a preparation, so a
  // mixed dose calculates nothing.
  const anyFeed = dose.components.some((c) => c.basis === 'feed');
  const anyWeight = dose.components.some((c) => c.basis === 'weight');
  if (anyFeed && anyWeight) return [];

  const cap = dose.cap;
  const weightComponents = dose.components.filter((c: DoseComponent) => c.basis === 'weight');

  const out: DoseAmount[] = weightComponents
    .filter((c) => c.lo != null && Number.isFinite(c.lo))
    .map((c) => {
      let lo = c.lo * kg;
      let hi = c.hi != null ? c.hi * kg : undefined;

      // An absolute ceiling overrides the scaled figure once the patient is
      // big enough. Only a PER-DOSE cap may clamp: a cumulative one limits the
      // whole course, and clamping a single dose to it would under-dose. Units
      // must agree -- an IU cap says nothing about a mg dose.
      // A rate ("mg/min") is never clamped by a per-dose amount.
      let capped = false;
      if (cap && cap.kind === 'perDose' && cap.unit === c.unit && !c.per) {
        const ceiling = cap.hi != null ? cap.hi : cap.lo;
        if (hi != null && hi > ceiling) {
          hi = ceiling;
          capped = true;
        }
        if (lo > ceiling) {
          lo = ceiling;
          hi = undefined;
          capped = true;
        }
      }

      // A bound is a ceiling or floor, not a point value: "<4 mg/kg" scales to
      // "≤ ...", never to a bare number that reads as the intended dose.
      const qualifier: DoseAmount['qualifier'] = c.bound === 'max' || capped ? '≤' : c.bound === 'min' ? '≥' : '';

      // The time unit stays on the figure: "0.4 mg/min" must never read as a bolus.
      const amount: DoseAmount = { label: c.label ?? '', lo, unit: c.per ? `${c.unit}/${c.per}` : c.unit, qualifier, capped };
      if (hi != null) amount.hi = hi;
      return amount;
    });

  // All or nothing. If any weight component failed to yield a figure, show
  // none: the survivors would present one drug of a combination as the whole.
  return out.length === weightComponents.length ? out : [];
}

/**
 * Doses known to be wrong AS PUBLISHED. The dose is still shown -- hiding it
 * would leave a clinician wondering where it went -- but never calculated, and
 * always with the reason and the figure to use instead.
 *
 * Carried over verbatim from the previous app, where each was verified.
 * Matched narrowly: agent key, taxon and a substring of the dose text must all
 * agree, so the same drug in another species is never flagged.
 */
export const KNOWN_DOSE_ERRORS = [
  {
    agentKey: 'azaperone', taxonId: 'zoo-hippopotamuses', match: '400',
    why: 'Published azaperone is 0.05–0.1 mg/kg in hippo BAM and 0.066–0.36 mg/kg across every species reported. 400–800 mg/kg is thousands of times that: a 1,500 kg hippo would get 600–1,200 g.',
    use: 'Use 0.05–0.1 mg/kg, or the 200–300 mg total-dose entry in the same table.',
  },
  {
    agentKey: 'penicillin g', taxonId: 'zoo-canids', match: '30 g/kg',
    why: 'Established veterinary penicillin G is 22,000–44,000 IU/kg. As printed, a 25 kg red wolf would receive 750 g.',
    use: 'Read as 30,000 IU/kg.',
  },
  {
    agentKey: 'lisinopril', taxonId: 'primates', match: '10 mg/kg',
    why: 'Lisinopril in apes is dosed as a TOTAL: 5 mg daily titrated to 20 mg BID, max 40 mg BID. The same table says 5–40 mg. A 60 kg chimp at 10 mg/kg would get 600 mg.',
    use: 'Use the 5–40 mg total-dose entry. Never scale by body weight.',
  },
  {
    agentKey: 'clindamycin', taxonId: 'primates', match: '125 mg/kg',
    why: '125 mg/kg BID is 250 mg/kg/day. Human dosing is 8–25 mg/kg/day and the dog/rat maximum tolerated dose is 300–600 mg/kg/day.',
    use: 'Read as 12.5 mg/kg IM, the established primate figure.',
  },
  {
    agentKey: 'piperazine', taxonId: 'primates', match: '605',
    why: 'The established pinworm dose is 65 mg/kg/day capped at 2.5 g, which is the figure this entry should carry.',
    use: 'Use 65 mg/kg PO q24h × 10 days.',
  },
  {
    agentKey: 'ephedrine', taxonId: 'primates', match: '1.25',
    why: 'This entry is the outlier. The established IV bolus for anaesthetic hypotension is 0.05–0.2 mg/kg, and the table lists 0.1–0.5 mg per ANIMAL above this line.',
    use: 'Start at 0.05–0.2 mg/kg IV and titrate.',
  },
  ...(['ketamine + midazolam', 'ketamine + dexmedetomidine'] as const).map((agentKey) => ({
    agentKey, taxonId: 'primates', match: 'fentanyl 3 mg/kg',
    why: 'As printed, fentanyl 3 mg/kg then 10 mg/kg/min. Both figures are around a thousand times any fentanyl dose in use, and read as micrograms (μg/kg) the entry makes sense.',
    use: 'Do not calculate from this entry. Check the original study for the fentanyl dose in μg/kg before use.',
  })),
] as const;

export type KnownDoseErrorEntry = { agentKey: string; taxonId: string; match: string; why: string; use: string };

/**
 * A rate no infusion is given at. Infusions in mg/kg/min run in fractions of a
 * milligram; 5 mg/kg/min or more is a misprint for μg/kg/min or mg/kg/h. This
 * does not suggest a figure -- it only refuses to calculate one.
 */
const IMPLAUSIBLE_RATE: KnownDoseErrorEntry = {
  agentKey: '', taxonId: '', match: '',
  why: 'The infusion rate is 5 mg/kg/min or more, which is far above any infusion rate in use. It is almost certainly a misprint, most likely for μg/kg/min.',
  use: 'Not calculated. Check the original source before using this entry.',
};

export function implausibleRate(dose: Pick<FormularyDose, 'components'>): boolean {
  return (dose.components ?? []).some(
    (c) => c.basis === 'weight' && c.per === 'min' && ((c.unit === 'mg' && c.lo >= 5) || c.unit === 'g'),
  );
}

export function knownDoseError(
  dose: Pick<FormularyDose, 'text' | 'components'>,
  agentKey: string | undefined,
  taxonId: string | undefined,
): KnownDoseErrorEntry | null {
  const key = (agentKey ?? '').toLowerCase();
  const text = dose.text ?? '';
  const listed = KNOWN_DOSE_ERRORS.find((e) => key.includes(e.agentKey) && taxonId === e.taxonId && text.includes(e.match));
  if (listed) return listed;
  return implausibleRate(dose) ? IMPLAUSIBLE_RATE : null;
}

/**
 * "Ketamine (K)/butorphanol (B)" must not render as plain "Ketamine" with the
 * rest greyed out -- that reads a two-drug protocol as one drug. Only a single
 * TRAILING parenthetical is split off as a brand name.
 */
export function splitAgentName(name: string): { base: string; brand: string } {
  const parens = name.match(/\([^()]*\)/g) ?? [];
  const m = name.match(/^([^(]+?)\s*(\([^()]*\))$/);
  if (parens.length === 1 && m) return { base: m[1].trim(), brand: m[2] };
  return { base: name.trim(), brand: '' };
}
