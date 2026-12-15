/**
 * Repairs dose rows that the source extraction split apart.
 *
 * A table row's Species/Comments cell often wrapped onto the next line, and
 * each line was stored as a separate "dose": "5 mg/kg PO q12h" followed by a
 * "dose" reading "Ratites/protozoal infections". Shown as-is, the second is an
 * empty card and the first has lost who it is for.
 *
 * A FRAGMENT is a row with no number, route, amount, frequency or duration.
 * Each is put back where it came from:
 *   - after a real dose: joined to that dose. "Species/comment" fills the
 *     species when the dose has none; anything else is added to its notes.
 *   - before any dose: a wrapped line of the drug's own comment, so it joins
 *     the drug's notes.
 *   - a lone unit or bracket ("mg/kg", "O)"): dropped.
 * A text-only instruction that stands alone ("To effect", "Use as directed")
 * is a real entry and stays a dose.
 *
 * Nothing is invented; every word moves, none is rewritten.
 */

const TABLE_REF = /\s*\(?\bsee\s+Table\s+\d+[-–.]\d+\)?/gi;
const WEB_ADDRESS = /\s*\b(?:https?:\/\/|www\.)\S+/gi;
export const stripTableRefs = (s) => s.replace(TABLE_REF, '').replace(WEB_ADDRESS, '').replace(/\s+([.,;])/g, '$1').trim();

export const isFragment = (d) =>
  !/\d/.test(d.text) && !d.routes && !d.components && !d.frequency && !d.duration && !d.once && !d.role;

const tidyFragment = (s) => s.trim().replace(/[\s/(,;]+$/, '');
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const joinText = (a, b) => (!a ? b : !b ? a : /^[a-z(]/.test(b) || !/[.;:!?]$/.test(a) ? `${a} ${b}` : `${a} ${b}`);
const addRefs = (a, b) => {
  const all = [...new Set([...(a ?? []), ...(b ?? [])])];
  return all.length ? all : undefined;
};

/** Returns the repaired doses and notes, and what was moved or dropped. */
export function repairDoses(agent) {
  const doses = [];
  const notes = (agent.notes ?? []).map((n) => ({ ...n, text: stripTableRefs(n.text) })).filter((n) => n.text);
  const moved = [];
  let noteOpen = false; // the last note is an unfinished wrapped line

  for (const src of agent.doses) {
    const d = { ...src };
    if (d.notes) d.notes = stripTableRefs(d.notes) || undefined;
    if (!d.notes) delete d.notes;
    if (!isFragment(d)) {
      doses.push(d);
      noteOpen = false;
      continue;
    }

    const text = d.text.trim();
    if (/^\W*[A-Za-z]{0,2}\W*$/.test(text) || /^(mg|mcg|μg|g|ml|mL|u|iu)\s*\/\s*kg$/i.test(text)) {
      // The fragment text is meaningless, but a note or reference on it is not.
      if (d.notes || d.refs) notes.push({ text: d.notes ?? '', ...(d.refs ? { refs: d.refs } : {}) });
      moved.push({ text, to: 'dropped (lone unit or bracket); its notes kept' });
      continue;
    }

    const prev = doses[doses.length - 1];
    const wrapped = !d.notes || /[/(,;]$/.test(text) || /^[a-z]/.test(text) || text.includes('/') || words(text) <= 2;

    if (prev && wrapped) {
      const clean = tidyFragment(text);
      const m = /^([A-Z][^/]{1,80})\/(.*)$/.exec(clean);
      let extra = clean;
      if (m && !prev.species) {
        prev.species = m[1].trim();
        extra = m[2].trim();
      }
      prev.notes = [prev.notes, extra, d.notes].filter(Boolean).reduce((acc, s) => joinText(acc, s), '') || undefined;
      if (!prev.notes) delete prev.notes;
      prev.refs = addRefs(prev.refs, d.refs);
      if (!prev.refs) delete prev.refs;
      moved.push({ text, to: 'joined to the dose above' });
      continue;
    }

    // Before any dose, only an obviously broken line is a wrapped comment: it
    // starts mid-sentence or ends mid-phrase. "To effect" stands on its own.
    const brokenLine = /^[a-z]/.test(text) || /[/(,;]$/.test(text) || (!d.notes && !/^[A-Z]/.test(text));
    if (!prev && (noteOpen || brokenLine)) {
      const line = [tidyFragment(text), d.notes].filter(Boolean).join(' ');
      if (noteOpen && notes.length) {
        const last = notes[notes.length - 1];
        last.text = joinText(last.text, line);
        last.refs = addRefs(last.refs, d.refs);
      } else {
        notes.push({ text: line, ...(d.refs ? { refs: d.refs } : {}) });
      }
      noteOpen = !/[.!?]$/.test(line);
      moved.push({ text, to: 'moved to the drug notes' });
      continue;
    }

    doses.push(d);
    noteOpen = false;
  }

  // A reference with no note text still belongs to the drug: keep it on a
  // short pointer so the citation stays reachable.
  for (const n of notes) {
    if (!n.text) n.text = 'Supporting references for this drug';
    if (!n.refs?.length) delete n.refs;
  }
  return { doses, notes, moved };
}
