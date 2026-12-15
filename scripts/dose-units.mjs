/**
 * Units and time rates for dose components.
 *
 * The source components carry "mg" for "0.2 mg/kg/min" -- the per-minute part
 * was lost. Calculated as-is, a propofol infusion rate reads as a bolus. Each
 * weight component is located in the written dose to recover its rate, and a
 * dose whose rate cannot be pinned to a component is not calculated at all.
 */

const UNIT_ALIASES = { ml: 'mL', ug: 'μg', mcg: 'μg', µg: 'μg', Ug: 'U', iu: 'IU' };
export const normaliseUnit = (u) => UNIT_ALIASES[u] ?? UNIT_ALIASES[u?.toLowerCase?.()] ?? u;

const PER = { min: 'min', minute: 'min', h: 'h', hr: 'h', hour: 'h', day: 'day', d: 'day', '24h': 'day', '24 h': 'day' };
const RATE_ANYWHERE = /\/\s*kg\s*(?:\/\s*|per\s+)(min|minute|hr|hour|h|day|d|24\s*h)\b/i;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const numPattern = (n) => {
  const s = String(n);
  // The text may write 1000 as "1,000" or "1 000", and 0.5 as ".5".
  const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, '[ ,]?');
  if (s.startsWith('0.')) return `(?:0?${esc(s.slice(1))}0*)`;
  // "2" is also written "2.0"; "1.5" as "1.50".
  return Number.isInteger(n) ? `${grouped}(?:\\.0+)?` : `${grouped.replace(/\./g, '\\.')}0*`;
};

/**
 * Adds `per` ('min' | 'h' | 'day') to each weight component whose written
 * dose is a rate. Returns false when the dose is a rate but a component could
 * not be matched: the caller must then not calculate it.
 */
export function resolveRates(text, components) {
  if (!components?.length) return true;
  const anyRate = RATE_ANYWHERE.test(text);
  let ok = true;
  // Components appear in the text in order: "2 μg/kg IV or 2 μg/kg/hr" is two
  // components with the same number, so each search starts after the last hit.
  let cursor = 0;
  for (const c of components) {
    c.unit = normaliseUnit(c.unit);
    if (c.basis !== 'weight' || !anyRate) continue;
    const range = c.hi != null ? `${numPattern(c.lo)}\\s*[–-]\\s*${numPattern(c.hi)}` : numPattern(c.lo);
    const re = new RegExp(`(?:^|[^\\d.])${range}\\s*(?:${esc(c.unit)}|${esc(c.unit.toLowerCase())}|mcg|ug|µg|μg|ml)\\s*\\/\\s*kg(?:\\s*(?:\\/\\s*|per\\s+)(min|minute|hr|hour|h|day|d|24\\s*h)\\b)?`, 'gi');
    re.lastIndex = cursor;
    let m = re.exec(text);
    if (!m) {
      re.lastIndex = 0;
      m = re.exec(text);
    }
    if (!m) {
      ok = false;
      continue;
    }
    cursor = m.index + m[0].length;
    if (m[1]) c.per = PER[m[1].toLowerCase().replace(/\s+/g, ' ')] ?? PER[m[1].toLowerCase().replace(/\s/g, '')];
  }
  return ok;
}
