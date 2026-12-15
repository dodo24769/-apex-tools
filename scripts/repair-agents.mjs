/**
 * Repairs agent (drug) names damaged when the source tables were extracted.
 *
 * Nothing here invents a drug name. A row is either:
 *   - cleaned     (spacing, dangling brackets, trailing punctuation),
 *   - joined      (a name wrapped onto a second row -- "Procaine penicillin G
 *                  with" + "benzathine" -- becomes one agent with both rows' doses),
 *   - relabelled  (a bullet formulation row gets its parent drug's name), or
 *   - WITHHELD    (the row has no identifiable drug, or its doses demonstrably
 *                  belong to a different drug). Withheld rows are listed in the
 *                  import report for clinical review and never reach the app.
 *
 * Why cross-references are withheld rather than shown: in the source index a
 * "Lignocaine see Lidocaine" line took the place of a drug whose name was lost,
 * and kept that drug's doses (it holds a lincomycin dose). The true name cannot
 * be recovered from the data, so the doses cannot be shown under any name.
 */

const SALT_WORDS = new Set([
  'acid', 'acetate', 'enanthate', 'benzathine', 'bacterin', 'free', 'sodium', 'hydrochloride',
  'maleate', 'citrate', 'phosphate', 'sulfate', 'sulphate', 'hcl', 'decanoate', 'propionate',
]);

/* Table group labels that the extraction glued to the front of a drug name:
   "Mustelids Amikacin", "Ailurid\u2014 Red Pandas Buprenorphine", "Other Atropine". */
const GROUP_PREFIX =
  /^(?:(?:Mephitid|Mustelid|Procyonid|Viverrid|Ailurid|Euplerid|Herpestid)s?\s*(?:\u2014\s*(?:skunks|Red Pandas|F\s?ossas?))?|Other|Antibiotics and Antifungals|Antibiotics|Cephalosporins|Gabapentinoids – Target Excitatory Neurotransmitters|Fluids:)\s+(?=\S)/;

export const stripGroupPrefix = (name) => name.replace(/\s+/g, ' ').trim().replace(GROUP_PREFIX, '');

/* Pairs that are one product, not two rows: "Trimethoprim Sulfadiazine", "Procaine Penicillin". */
const COMBO_PARTNERS = /\b(trimethoprim|procaine|benzathine|penicillin)\b/i;

const count = (s, ch) => s.split(ch).length - 1;
const openParens = (s) => count(s, '(') - count(s, ')');
const words = (s) => s.replace(/\([^()]*\)/g, ' ').trim().split(/\s+/).filter(Boolean);

export function keyOf(name) {
  return name
    .toLowerCase()
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\s*-\s*/g, '')
    .replace(/[^a-z0-9/+ ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when a name is two or more KNOWN drug names run together
 * ("Carboplatin Bleomycin"), or repeats one ("... Lidocaine HCl 2% Lidocaine").
 * Known means: the name of a single-drug row elsewhere in the formulary.
 */
export function runTogether(bare, vocab) {
  const w = bare.split(' ').filter(Boolean);
  // Every way of covering the words with known names, at least two of them
  // capitalised, and nothing left over.
  const memo = new Map();
  const cover = (i) => {
    if (i === w.length) return 0;
    if (memo.has(i)) return memo.get(i);
    let best = -1;
    for (let j = Math.min(w.length, i + 3); j > i; j--) {
      const seg = w.slice(i, j).join(' ');
      if (!vocab.has(seg.toLowerCase())) continue;
      const rest = cover(j);
      if (rest >= 0) best = Math.max(best, rest + (/^[A-Z]/.test(seg) ? 1 : 0));
    }
    memo.set(i, best);
    return best;
  };
  // Recognised salt forms, not two drugs.
  if (/^Penicillin G (procaine|benzathine)\b/i.test(bare)) return false;
  if (w.length >= 2 && cover(0) >= 2) return true;
  // Two known single-word drugs side by side with nothing between them.
  for (let i = 0; i < w.length - 1; i++) {
    const a = w[i].replace(/[^A-Za-z/-]/g, '');
    const b = w[i + 1].replace(/[^A-Za-z/-]/g, '');
    if (/^[A-Z]/.test(a) && (/^[A-Z]/.test(b) || /[-/]/.test(b)) && !COMBO_PARTNERS.test(a + " " + b) && a.length > 4 && b.length > 4 && vocab.has(a.toLowerCase()) && vocab.has(b.toLowerCase()) && !SALT_WORDS.has(b.toLowerCase())) return true;
  }
  const seen = new Set();
  for (let i = 0; i < w.length; i++) {
    if (!/^[A-Z][a-z]{4,}$/.test(w[i]) || !vocab.has(w[i].toLowerCase())) continue;
    if (seen.has(w[i].toLowerCase())) return true;
    seen.add(w[i].toLowerCase());
  }
  return false;
}

/** Why a name is not a usable drug, or undefined when it is. */
export function withholdReason(agent, sectionTitle, vocab) {
  const name = agent.name.replace(/\([^()]*\bsee\b[^()]*\)/gi, '').trim();
  if (/considerations/i.test(sectionTitle)) return 'prose paragraph parsed as a drug row';
  if (/\bsee\b/i.test(name)) return 'cross-reference line holding another drug’s doses';
  if (/^schedule\b/i.test(name)) return 'controlled-drug schedule label, drug name lost';
  if (/\[\d+\]/.test(name)) return 'several table rows flattened into one';
  if (/^[–\u2014]/.test(name)) return 'several table rows flattened into one';
  const bare = name.replace(/\([^()]*\)/g, ' ').replace(/\s+/g, ' ');
  if (vocab && runTogether(bare, vocab)) return 'several table rows flattened into one';
  // A combination that starts again: "Ketamine + diazepam Ketamine + medetomidine".
  const w = bare.split(' ');
  for (let i = 1; i < w.length - 1; i++) {
    if (!/^[A-Z][a-z]{3,}$/.test(w[i]) || w[i + 1] !== '+' || ['+', 'and', 'or', '/'].includes(w[i - 1])) continue;
    if (w.slice(0, i).some((x) => x.toLowerCase() === w[i].toLowerCase())) return 'several table rows flattened into one';
  }
  if (/^([A-Z][a-z]{3,})\s+\1\b/.test(bare)) return 'several table rows flattened into one';
  // A species/body-weight row from a neighbouring table: no dose at all.
  if (agent.doses.length && agent.doses.every((d) => !d.components && !d.routes && /^[\sa-z)]*[\d.,]+\s*[–-]\s*[\d.,]+\s*k?g\s*$/.test(d.text))) {
    return 'species body-weight row, not a drug';
  }
  return undefined;
}

function tidy(name) {
  let n = name.replace(/\s+/g, ' ').trim();
  n = n.replace(/([A-Za-z])- (\d)/g, '$1-$2'); // "SARS-CoV- 2"
  n = n.replace(/^([SRDL]) -(?=[A-Za-z])/, '$1-'); // "S -Ketamine"
  n = n.replace(/\([^()]*\bsee\b[^()]*\)/gi, '').trim(); // "(also see Eugenol)"
  // A leading brand tail from the row above: "... 300) Oxytetracycline".
  const lead = /^[^()]*\)\s*(.+)$/.exec(n);
  if (lead && openParens(n) < 0) n = lead[1];
  // A bracket opened and never closed: the rest of it was lost.
  while (openParens(n) > 0) n = n.slice(0, n.lastIndexOf('(')).trim();
  n = n.replace(/(\s+with|[\s,;:+–\u2014-])+$/, '');
  if (words(n).length > 8 && n.includes(':')) n = n.slice(0, n.indexOf(':')).trim();
  return n;
}

function isContinuation(prev, cur) {
  if (!prev) return false;
  const first = cur.name.split(/\s+/)[0];
  if (/^[^(]*\)$/.test(cur.name.trim())) return true; // "Pfizer)"
  if (!/^[a-z]/.test(cur.name)) return false;
  if (/(\bwith|[-–(+,;])\s*$/.test(prev.name) || openParens(prev.name) > 0) return true;
  return SALT_WORDS.has(first.toLowerCase());
}

const VACCINE_TARGET = /virus|sars-cov|\bEEE\b|\bWNV\b|rabies|distemper|influenza|parvo|leptospir|calicivirus|herpes/i;

/**
 * Repairs one section's agents. Mutates nothing; returns the kept agents and
 * the withheld ones with reasons.
 */
export function repairAgents(input, sectionTitle, vocab) {
  const agents = input.map((a) => ({ ...a, name: stripGroupPrefix(a.name) }));
  const kept = [];
  const withheld = [];
  let parentName;
  for (const src of agents) {
    const prev = kept[kept.length - 1];
    if (prev && isContinuation(prev.raw, src)) {
      const tail = src.name.trim();
      const joined = /^[^(]*\)$/.test(tail) && openParens(prev.raw.name) <= 0
        ? prev.raw.name
        : /-$/.test(prev.raw.name) ? prev.raw.name + tail : `${prev.raw.name} ${tail}`;
      prev.raw = { ...prev.raw, name: joined };
      prev.agent = { ...prev.agent, doses: [...prev.agent.doses, ...src.doses] };
      continue;
    }
    const reason = withholdReason(src, sectionTitle, vocab);
    if (reason) {
      withheld.push({ name: src.name, reason, doses: src.doses.map((d) => d.text) });
      continue;
    }
    let raw = src;
    if (/^•/.test(src.name)) {
      if (!parentName) {
        withheld.push({ name: src.name, reason: 'formulation row with no parent drug', doses: src.doses.map((d) => d.text) });
        continue;
      }
      raw = { ...src, name: `${parentName} – ${src.name.replace(/^•\s*/, '')}` };
    }
    kept.push({ raw, agent: { ...src } });
    if (!/^•/.test(src.name)) parentName = tidy(src.name);
  }

  const out = [];
  for (const { raw, agent } of kept) {
    let name = tidy(raw.name);
    if (/vaccin/i.test(sectionTitle) && VACCINE_TARGET.test(name) && !/vaccin|bacterin|toxoid/i.test(name)) name += ' vaccine';
    if (!name) {
      withheld.push({ name: raw.name, reason: 'no name left after cleaning', doses: agent.doses.map((d) => d.text) });
      continue;
    }
    out.push({ ...agent, name, key: keyOf(name) });
  }
  return { agents: out, withheld };
}

/** Names of single-drug rows: short, capitalised, no brackets or cross-references. */
export function buildVocabulary(allNames) {
  const v = new Set();
  for (const raw of allNames) {
    const n = stripGroupPrefix(raw);
    if (/[()[\]:;,+•–\u2014]|\bsee\b|\d/i.test(n)) continue;
    if (!/^[A-Za-z]/.test(n) || n.split(' ').length > 3) continue;
    v.add(n.toLowerCase());
  }
  return v;
}
