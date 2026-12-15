/**
 * Clinical protocols: stacked cards, never tables.
 *
 * Every protocol carries a review record, and the presentation layer MUST
 * render anything not `verified` under a visible warning. Protocol content --
 * euthanasia agents, CPR doses, insulin rates -- has to be written and signed
 * off by a qualified clinician against current primary sources. The type
 * exists so unreviewed text cannot quietly look authoritative.
 */

export type ProtocolCategory =
  | 'emergency'
  | 'neurology'
  | 'endocrine'
  | 'respiratory'
  | 'toxicology'
  | 'fluids'
  | 'anaesthesia'
  | 'euthanasia';

export interface ProtocolReview {
  status: 'draft' | 'verified';
  /** Name and credentials of the reviewing clinician. Required when verified. */
  reviewedBy?: string;
  /** ISO 8601 date of sign-off. Required when verified. */
  reviewedOn?: string;
}

/** One labelled value within a card, e.g. { label: "Route", value: "IV" }. */
export interface KeyValue {
  label: string;
  value: string;
}

/** A drug inside a protocol step, rendered as its own card. */
export interface ProtocolDrug {
  agentId?: string;
  name: string;
  /** Dose, route, frequency, indications -- as key-value rows. */
  rows: KeyValue[];
  /**
   * Present when the step should show a live volume for the current patient.
   * Omitted for anything that is not a straightforward weight-based dose.
   */
  calculable?: {
    doseMgPerKg: number;
    concentrationMgPerMl: number;
  };
  studyCitationIds?: string[];
}

export interface ProtocolStep {
  heading: string;
  body?: string;
  bullets?: string[];
  drugs?: ProtocolDrug[];
  /** A step that must not be skipped, e.g. secondary confirmation of death. */
  mandatory?: boolean;
}

export interface ClinicalProtocol {
  id: string;
  title: string;
  category: ProtocolCategory;
  /** Taxon ids the protocol applies to; empty means general. */
  taxonIds: string[];
  summary: string;
  steps: ProtocolStep[];
  review: ProtocolReview;
}
