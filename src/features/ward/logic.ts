import type {
  AdministrationLogEntry,
  DueState,
  FeedSchedule,
  MedicationSchedule,
  Patient,
  PatientStatus,
  Schedule,
  ScheduleStatus,
} from '@/types';

import { formatFigure } from '../../utils/calculators/core.ts';

/**
 * Pure ward logic: what is due, what is overdue, what the handover says.
 * Only type imports from the app, so it runs in plain Node for testing.
 *
 * The administration log is the single source of truth. Nothing here stores
 * "next due" -- it is derived every time from the log, so a stored value can
 * never disagree with what was actually given.
 */

export const DUE_SOON_MINUTES = 30;
/** A medication volume is flagged for recalculation past this weight change. */
export const WEIGHT_CHANGE_RECHECK = 0.05;

const MIN = 60_000;
const HOUR = 60 * MIN;

/** The most recent log entry for a schedule, of any outcome. */
export function lastEntry(scheduleId: string, log: readonly AdministrationLogEntry[]): AdministrationLogEntry | undefined {
  let latest: AdministrationLogEntry | undefined;
  for (const e of log) {
    if (e.scheduleId !== scheduleId) continue;
    if (!latest || Date.parse(e.administeredAt) > Date.parse(latest.administeredAt)) latest = e;
  }
  return latest;
}

/**
 * When the next round is due.
 *
 * Measured from the last ACTIONED round -- given, partial, refused or skipped
 * -- not from the original start time. A refused feed is still a round that
 * was attended; re-offering it immediately is not the plan, and anchoring to
 * the start time would make a late dose leave the next one due almost at once.
 * Refusals are not hidden: the handover lists them.
 */
export function nextDueAt(schedule: Schedule, log: readonly AdministrationLogEntry[]): Date {
  const last = lastEntry(schedule.id, log);
  if (!last) return new Date(schedule.startsAt);
  return new Date(Date.parse(last.administeredAt) + schedule.intervalHours * HOUR);
}

export function scheduleStatus(schedule: Schedule, log: readonly AdministrationLogEntry[], now: Date): ScheduleStatus {
  const last = lastEntry(schedule.id, log);
  const base = { scheduleId: schedule.id, ...(last ? { lastAdministeredAt: last.administeredAt } : {}) };

  const ended = !schedule.active || (schedule.endsAt !== undefined && now.getTime() >= Date.parse(schedule.endsAt));
  if (ended) return { ...base, state: 'ended' };

  const due = nextDueAt(schedule, log);
  const minutesUntilDue = Math.round((due.getTime() - now.getTime()) / MIN);

  let state: DueState;
  if (minutesUntilDue < 0) state = 'overdue';
  else if (minutesUntilDue <= DUE_SOON_MINUTES) state = 'dueSoon';
  else state = last ? 'completed' : 'upcoming';

  return { ...base, state, nextDueAt: due.toISOString(), minutesUntilDue };
}

/** Worst state first: what the ward should look at before anything else. */
export const STATE_RANK: Record<DueState, number> = { overdue: 0, dueSoon: 1, upcoming: 2, completed: 3, ended: 4 };

/** A patient's most urgent schedule state, or undefined when none is running. */
export function patientUrgency(
  patientId: string,
  schedules: readonly Schedule[],
  log: readonly AdministrationLogEntry[],
  now: Date,
): DueState | undefined {
  let worst: DueState | undefined;
  for (const s of schedules) {
    if (s.patientId !== patientId) continue;
    const st = scheduleStatus(s, log, now).state;
    if (st === 'ended') continue;
    if (worst === undefined || STATE_RANK[st] < STATE_RANK[worst]) worst = st;
  }
  return worst;
}

export function latestWeightGrams(patient: Patient): number | undefined {
  if (patient.weights.length === 0) return undefined;
  return [...patient.weights].sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))[0].grams;
}

/**
 * True when a medication volume was calculated for a weight the patient no
 * longer has. A fixed volume on an animal that has lost weight is an overdose,
 * so a change past the threshold must be surfaced, not silently tolerated.
 * Returns false when there is nothing to compare (no basis recorded, or no
 * current weight) -- the absence of a basis is shown separately.
 */
export function volumeNeedsRecheck(med: MedicationSchedule, patient: Patient): boolean {
  if (!med.basis) return false;
  const now = latestWeightGrams(patient);
  if (now === undefined) return false;
  const then = med.basis.weightGramsAtCalculation;
  if (!(then > 0)) return false;
  return Math.abs(now - then) / then >= WEIGHT_CHANGE_RECHECK;
}

/** Volume per administration from a dose rate, a weight and a concentration. */
export function medicationVolumeMl(doseMgPerKg: number, weightGrams: number, concentrationMgPerMl: number): number | undefined {
  if (![doseMgPerKg, weightGrams, concentrationMgPerMl].every((n) => Number.isFinite(n) && n > 0)) return undefined;
  return ((weightGrams / 1000) * doseMgPerKg) / concentrationMgPerMl;
}

/* ------------------------------ handover text ------------------------------ */

const STATUS_LABEL: Record<PatientStatus, string> = { critical: 'CRITICAL', stable: 'STABLE', holding: 'HOLDING' };
const STATE_LABEL: Record<DueState, string> = {
  overdue: 'OVERDUE',
  dueSoon: 'DUE SOON',
  upcoming: 'UPCOMING',
  completed: 'GIVEN',
  ended: 'ENDED',
};

const pad = (n: number) => String(n).padStart(2, '0');
/** 24-hour local time with the date, unambiguous across a night shift. */
export function formatWhen(iso: string | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatWeight(grams: number | undefined): string {
  if (grams === undefined) return 'no weight recorded';
  return grams >= 1000 ? `${Math.round(grams) / 1000} kg` : `${Math.round(grams * 10) / 10} g`;
}

function describe(s: Schedule): string {
  if (s.kind === 'feed') {
    const f = s as FeedSchedule;
    return `FEED  ${f.dietType} ${f.amount.value} ${f.amount.unit} ${f.route.replace(/_/g, ' ')} q${f.intervalHours}h`;
  }
  const m = s as MedicationSchedule;
  return `MED   ${m.agentName} ${formatFigure(m.volumeMl)} mL ${m.route} q${m.intervalHours}h`;
}

/**
 * The shift handover as plain text: readable when pasted into a message, an
 * email or a ward whiteboard system, with no formatting to lose. Patients are
 * ordered critical first; within each, the most urgent schedule first.
 */
export function handoverText(input: {
  patients: readonly Patient[];
  schedules: readonly Schedule[];
  log: readonly AdministrationLogEntry[];
  now: Date;
  handedOverBy: string;
}): string {
  const { patients, schedules, log, now, handedOverBy } = input;
  const active = patients.filter((p) => !p.dischargedAt);
  const statusRank: Record<PatientStatus, number> = { critical: 0, holding: 1, stable: 2 };
  const ordered = [...active].sort((a, b) => statusRank[a.status] - statusRank[b.status] || a.caseId.localeCompare(b.caseId));

  const lines: string[] = [
    'WARD HANDOVER',
    `${formatWhen(now.toISOString())} by ${handedOverBy}`,
    `${active.length} patient${active.length === 1 ? '' : 's'}`,
    '',
  ];

  if (ordered.length === 0) lines.push('No patients on the ward.');

  const since = now.getTime() - 24 * HOUR;

  for (const p of ordered) {
    lines.push('----------------------------------------');
    lines.push(`${p.caseId}  ${p.taxonName}  [${STATUS_LABEL[p.status]}]`);
    lines.push(`Housing: ${p.housing || '-'}   Weight: ${formatWeight(latestWeightGrams(p))}`);

    const mine = schedules
      .filter((s) => s.patientId === p.id)
      .map((s) => ({ s, st: scheduleStatus(s, log, now) }))
      .filter((x) => x.st.state !== 'ended')
      .sort((a, b) => STATE_RANK[a.st.state] - STATE_RANK[b.st.state]);

    if (mine.length === 0) lines.push('  No active feeds or medications.');
    for (const { s, st } of mine) {
      lines.push(`  ${describe(s)}`);
      lines.push(`        ${STATE_LABEL[st.state]} · next ${formatWhen(st.nextDueAt)} · last ${formatWhen(st.lastAdministeredAt)}`);
      if (s.kind === 'medication' && volumeNeedsRecheck(s as MedicationSchedule, p)) {
        lines.push('        ! WEIGHT HAS CHANGED SINCE THIS VOLUME WAS CALCULATED - RECHECK');
      }
    }

    // Refusals and skips in the last 24 h are the things a handover must not lose.
    const missed = log
      .filter((e) => e.patientId === p.id && (e.outcome === 'refused' || e.outcome === 'skipped' || e.outcome === 'partial'))
      .filter((e) => Date.parse(e.administeredAt) >= since);
    for (const e of missed) {
      const sched = schedules.find((s) => s.id === e.scheduleId);
      const what = sched ? (sched.kind === 'feed' ? (sched as FeedSchedule).dietType : (sched as MedicationSchedule).agentName) : 'unknown';
      lines.push(`  ! ${e.outcome.toUpperCase()} ${what} at ${formatWhen(e.administeredAt)}${e.note ? ` - ${e.note}` : ''}`);
    }
  }

  lines.push('----------------------------------------');
  return lines.join('\n');
}
