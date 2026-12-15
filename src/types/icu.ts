/**
 * In-ward feed and medication log.
 *
 * Two rules shape this file:
 *
 *  1. Weight is stored in GRAMS, always. The g/kg toggle is display only.
 *     Mixing units in storage is how a serial weight trend acquires a
 *     thousand-fold step, and how a dose is calculated for the wrong animal.
 *
 *  2. The administration log is append-only and is the source of truth.
 *     "Last administered" and "next due" are DERIVED from it, never stored
 *     independently -- a stored value that disagrees with the log is a
 *     missed or doubled dose.
 */

export type PatientStatus = 'critical' | 'stable' | 'holding';

export interface WeightEntry {
  grams: number;
  /** ISO 8601. */
  recordedAt: string;
  recordedBy: string;
}

export interface Patient {
  id: string;
  /** Intake or case number as the clinic writes it. */
  caseId: string;
  taxonId?: string;
  /** Free text when the taxon is not in the formulary, e.g. "Pangolin (juvenile)". */
  taxonName: string;
  /** Oldest first. The latest entry is the current weight. */
  weights: WeightEntry[];
  housing: string;
  status: PatientStatus;
  admittedAt: string;
  dischargedAt?: string;
}

export type WeightDisplayUnit = 'g' | 'kg';

export const FEED_ROUTES = ['crop_gavage', 'gavage', 'assist_feed', 'dish'] as const;
export type FeedRoute = (typeof FEED_ROUTES)[number];

interface ScheduleBase {
  id: string;
  patientId: string;
  /** Hours between administrations, e.g. 8 for q8h. */
  intervalHours: number;
  /** ISO 8601 time of the first administration. */
  startsAt: string;
  endsAt?: string;
  active: boolean;
  /** Notification ids from expo-notifications, so they can be cancelled. */
  notificationIds: string[];
}

export interface FeedSchedule extends ScheduleBase {
  kind: 'feed';
  dietType: string;
  caloricTargetKcalPerDay?: number;
  /** Amount per feed, with its unit. */
  amount: { value: number; unit: 'mL' | 'g' };
  route: FeedRoute;
}

export interface MedicationSchedule extends ScheduleBase {
  kind: 'medication';
  agentName: string;
  agentId?: string;
  /** Volume per administration, mL. */
  volumeMl: number;
  route: string;
  /**
   * What the volume was calculated from, kept so it can be re-checked when the
   * patient's weight changes. A stale volume on a patient that has lost weight
   * is an overdose.
   */
  basis?: {
    doseMgPerKg: number;
    concentrationMgPerMl: number;
    weightGramsAtCalculation: number;
  };
}

export type Schedule = FeedSchedule | MedicationSchedule;

export interface AdministrationLogEntry {
  id: string;
  scheduleId: string;
  patientId: string;
  administeredAt: string;
  /** Profile userId, or the guest identifier in offline mode. */
  clinicianId: string;
  outcome: 'given' | 'refused' | 'skipped' | 'partial';
  note?: string;
}

/**
 * Derived from the schedule and the log at render time -- see rule 2 above.
 *
 *   overdue    past the next due time
 *   dueSoon    within 30 minutes of it
 *   completed  given this cycle, next one not yet close
 *   upcoming   never given, first one not yet close
 *   ended      stopped, or past its end time -- nothing more is due
 */
export type DueState = 'overdue' | 'dueSoon' | 'upcoming' | 'completed' | 'ended';

export interface ScheduleStatus {
  scheduleId: string;
  state: DueState;
  lastAdministeredAt?: string;
  nextDueAt?: string;
  /** Negative when overdue. */
  minutesUntilDue?: number;
}

/** The plain-text shift handover, one per export. */
export interface HandoverSummary {
  generatedAt: string;
  generatedBy: string;
  text: string;
}
