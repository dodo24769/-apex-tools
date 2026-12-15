/**
 * Formulary records.
 *
 * The shape of a dose here is not a fresh design: it carries forward the
 * clinical safety rules the previous app learned from real defects, each of
 * which put a wrong number in front of a clinician before it was fixed. They
 * are encoded in the types so that a screen cannot render a dose without
 * confronting them:
 *
 *  - `basis`   A per-kilogram figure is only scaled by body weight when the
 *              kilogram is of ANIMAL. "250 mg/kg feed" is a medicated-feed
 *              concentration; scaling it by body weight is a gross overdose.
 *  - `components` is an array. A combination or staged regimen shows every
 *              component or none -- rendering the first alone is how one drug
 *              of a three-drug protocol gets drawn up by itself.
 *  - `bound`   "<= 4 mg/kg" is a ceiling, not a target. Dropping the operator
 *              turns a toxicity limit into a dose.
 *  - `cap`     Only a per-dose cap may clamp a calculation, and only when its
 *              unit matches. A cumulative course limit never clamps a single
 *              administration.
 */

/**
 * Book provenance is deliberately unrepresentable. These keys are typed
 * `never`, so an object literal carrying any of them fails to compile --
 * the sanitisation is enforced by the type checker, not by review.
 */
interface NoBookProvenance {
  sourceBook?: never;
  bookEdition?: never;
  editor?: never;
  chapter?: never;
  pageNumber?: never;
  tableNumber?: never;
  pubmedUrl?: never;
}

/**
 * A route as written in the formulary: "IM", "PO", "in water", "IM/IV",
 * "epidural". Deliberately a string. The imported data carries routes no
 * fixed list anticipated, and a union that pretended otherwise would either
 * reject real doses or be quietly widened with casts.
 */
export type Route = string;

export type DoseBasis =
  /** Scaled by the patient's body weight. The only basis that is. */
  | 'weight'
  /** Concentration in feed, water or a bath. Never scaled by body weight. */
  | 'feed'
  /** A fixed total, not per-kilogram. */
  | 'fixed'
  /** Per square metre of body surface area. */
  | 'area';

export interface DoseComponent {
  /** Label within a combination, e.g. "Ketamine" in a K/M/B protocol. */
  label?: string;
  lo: number;
  /** Upper end of a range; absent for a single value. */
  hi?: number;
  /** Mass or unit per basis, e.g. "mg", "µg", "IU". */
  unit: string;
  basis: DoseBasis;
  /** Present when the figure is a limit rather than a value. */
  bound?: 'max' | 'min';
  /** A rate: "mg/kg/min" is unit "mg", per "min". Absent for a single dose. */
  per?: 'min' | 'h' | 'day';
}

export interface DoseCap {
  lo: number;
  hi?: number;
  unit: string;
  /** Only `perDose` may clamp a calculated amount. */
  kind: 'perDose' | 'cumulative';
}

export interface DoseRecord extends NoBookProvenance {
  id: string;
  agentId: string;
  taxonIds: string[];
  /** Species or subgroup the dose was studied in, when narrower than the taxon. */
  species?: string;

  /** The dose as written, shown verbatim above any calculated figure. */
  text: string;
  /**
   * Parsed quantities. EMPTY means "show no calculated number" -- the correct
   * outcome for baths, drinking water, ppm and drops. Never fall back to a guess.
   */
  components: DoseComponent[];
  cap?: DoseCap;

  routes: Route[];
  /** As written, e.g. "q12h". */
  frequency?: string;
  /** Parsed interval, for scheduling into the ICU tracker. */
  frequencyHours?: number;
  duration?: string;
  once?: boolean;
  /** CRI tables split a drug into a loading dose and an infusion rate. */
  role?: 'loading' | 'cri';

  indications?: string;
  notes?: string;
  /** Backed by pharmacokinetic or pharmacodynamic data. */
  pkBacked?: boolean;

  /** Keys into the citations collection. Local references only. */
  studyCitationIds?: string[];
}

export interface Agent extends NoBookProvenance {
  id: string;
  /** Generic name. */
  name: string;
  brandNames?: string[];
  drugClass?: string;
}

/**
 * A figure known to be wrong as published. The dose is still shown -- hiding
 * it would leave a clinician wondering where it went -- but never calculated,
 * and always with the reason and the figure to use instead.
 */
export interface KnownDoseError {
  agentId: string;
  taxonId: string;
  /** Substring that identifies the erroneous dose text. */
  match: string;
  why: string;
  use: string;
}

export type TaxonSection = 'exotics' | 'zoo';

/**
 * A species group tile. Name and icon only -- the design forbids table counts,
 * dose counts or subtitles on a tile, so there is no field to hold them.
 */
export interface Taxon extends NoBookProvenance {
  id: string;
  name: string;
  /** Icon identifier, resolved by the presentation layer. */
  icon: string;
  section: TaxonSection;
  /**
   * Physiological parameters the calculators need. Kept on the taxon, never
   * hardcoded in a formula: blood volume in particular varies several-fold
   * between groups, and a canine 85 mL/kg applied to a bird is simply wrong.
   * Absent means the calculator must refuse, not assume.
   */
  physiology?: {
    /** Circulating blood volume, mL per kg. */
    bloodVolumeMlPerKg?: number;
    /** Maximum safe single diagnostic draw, as a fraction of blood volume. */
    maxSafeDrawFraction?: number;
    /** K factor for allometric energy scaling. */
    allometricK?: number;
  };
}

/* ------------------------------------------------------------------------ */
/* Imported formulary: the shape of src/data/formulary/, generated by        */
/* scripts/import-formulary.mjs. One file per taxon, loaded when opened.     */
/* ------------------------------------------------------------------------ */

/** A dose as stored. `components` empty or absent means: show no figure. */
export interface FormularyDose extends NoBookProvenance {
  text: string;
  notes?: string;
  species?: string;
  routes?: Route[];
  frequency?: string;
  frequencyHours?: number;
  duration?: string;
  once?: boolean;
  pkBacked?: boolean;
  role?: 'loading' | 'cri';
  components?: DoseComponent[];
  cap?: DoseCap;
  /** An infusion or daily rate whose figures could not be matched to their time unit: never calculated. */
  rateUnresolved?: true;
  /** Keys into the taxon's `citations`. Every one resolves; the importer guarantees it. */
  refs?: number[];
}

export interface FormularyAgent extends NoBookProvenance {
  /** Stable key shared across taxa, for cross-species lookup. */
  key: string;
  name: string;
  doses: FormularyDose[];
  /** Guidance about the drug as a whole for this species, not tied to one dose. */
  notes?: AgentNote[];
}

export interface AgentNote {
  text: string;
  refs?: number[];
}

/** Dose list for one topic, e.g. antimicrobials for rabbits. */
export interface DrugSection {
  kind: 'drugs';
  title: string;
  agents: FormularyAgent[];
}

/**
 * Non-dose reference material. Stored with columns and rows because that is
 * the source shape -- the app never renders it as a table: each row becomes
 * a card of labelled values.
 */
export interface ReferenceSection {
  kind: 'reference';
  title: string;
  columns: string[];
  rows: string[][];
}

export interface NotesSection {
  kind: 'notes';
  title: string;
  lines: string[];
}

export type FormularySection = DrugSection | ReferenceSection | NotesSection;

export interface FormularyGroup {
  /** e.g. "antimicrobial", "anesthesia", "emergency". */
  category: string;
  label: string;
  icon: string;
  sections: FormularySection[];
}

export interface TaxonFormulary {
  id: string;
  groups: FormularyGroup[];
  /** Peer-reviewed study citations, keyed by reference number, as formatted text. */
  citations: Record<string, string>;
}

/** An entry in taxa.json -- a species tile. Name and icon only. */
export interface TaxonEntry {
  id: string;
  name: string;
  icon: string;
  section: TaxonSection;
}

/** An entry in agents.json, for searching a drug across every taxon. */
export interface AgentIndexEntry {
  key: string;
  name: string;
  taxa: string[];
}
