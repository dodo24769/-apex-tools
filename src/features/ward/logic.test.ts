/*
 * Ward logic. Times are built with the LOCAL Date constructor so the expected
 * "HH:MM" strings hold in any timezone the tests run in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  handoverText, lastEntry, latestWeightGrams, medicationVolumeMl, nextDueAt, patientUrgency,
  scheduleStatus, volumeNeedsRecheck,
} from './logic.ts';

const at = (h: number, m = 0, day = 14) => new Date(2026, 8, day, h, m); // 2026-09-14 local
const iso = (h: number, m = 0, day = 14) => at(h, m, day).toISOString();

const patient = (over: object = {}) => ({
  id: 'p1', caseId: 'W-101', taxonName: 'Tawny owl', housing: 'Bay 3', status: 'stable' as const,
  admittedAt: iso(6), weights: [{ grams: 420, recordedAt: iso(7), recordedBy: 'u1' }], ...over,
});
const med = (over: object = {}) => ({
  id: 's1', patientId: 'p1', kind: 'medication' as const, agentName: 'Meloxicam', volumeMl: 0.06, route: 'PO',
  intervalHours: 8, startsAt: iso(8), active: true, notificationIds: [], ...over,
});
const feed = (over: object = {}) => ({
  id: 's2', patientId: 'p1', kind: 'feed' as const, dietType: 'Critical care formula', amount: { value: 4, unit: 'mL' as const },
  route: 'crop_gavage' as const, intervalHours: 4, startsAt: iso(8), active: true, notificationIds: [], ...over,
});
const given = (h: number, m = 0, over: object = {}) => ({
  id: `l${h}${m}`, scheduleId: 's1', patientId: 'p1', administeredAt: iso(h, m), clinicianId: 'u1', outcome: 'given' as const, ...over,
});

/* ----------------------------- next due / state ----------------------------- */

test('never given: next due is the start time', () => {
  assert.equal(nextDueAt(med(), []).getTime(), at(8).getTime());
});

test('given late: next due runs from the actual administration, not the start', () => {
  // q8h started 08:00, given 09:30 -> next 17:30, not 16:00
  assert.equal(nextDueAt(med(), [given(9, 30)]).getTime(), at(17, 30).getTime());
});

test('lastEntry picks the most recent, regardless of log order', () => {
  const log = [given(16), given(8), given(12)];
  assert.equal(lastEntry('s1', log)?.administeredAt, iso(16));
});

test('state: upcoming before the first dose is close', () => {
  assert.equal(scheduleStatus(med(), [], at(7)).state, 'upcoming');
});

test('state: due soon boundary is 30 minutes inclusive', () => {
  assert.equal(scheduleStatus(med(), [], at(7, 30)).state, 'dueSoon'); // exactly 30 min before
  assert.equal(scheduleStatus(med(), [], at(7, 29)).state, 'upcoming'); // 31 min before
});

test('state: overdue once past the due time', () => {
  const s = scheduleStatus(med(), [], at(8, 1));
  assert.equal(s.state, 'overdue');
  assert.equal(s.minutesUntilDue, -1);
});

test('state: exactly at the due time is due soon, not overdue', () => {
  assert.equal(scheduleStatus(med(), [], at(8)).state, 'dueSoon');
});

test('state: given this cycle and next not close -> completed', () => {
  const s = scheduleStatus(med(), [given(8)], at(9));
  assert.equal(s.state, 'completed');
  assert.equal(s.nextDueAt, iso(16));
  assert.equal(s.lastAdministeredAt, iso(8));
});

test('state: marking administered clears overdue', () => {
  const log = [];
  assert.equal(scheduleStatus(med(), log, at(8, 45)).state, 'overdue');
  const after = [given(8, 45)];
  assert.equal(scheduleStatus(med(), after, at(8, 46)).state, 'completed');
});

test('state: a stopped schedule is ended, never overdue', () => {
  assert.equal(scheduleStatus(med({ active: false }), [], at(23)).state, 'ended');
});

test('state: past its end time is ended', () => {
  assert.equal(scheduleStatus(med({ endsAt: iso(12) }), [], at(12)).state, 'ended');
  assert.equal(scheduleStatus(med({ endsAt: iso(12) }), [], at(11, 59)).state, 'overdue');
});

test('a refused round still advances the schedule', () => {
  const s = scheduleStatus(med(), [given(8, 0, { outcome: 'refused' })], at(9));
  assert.equal(s.state, 'completed');
  assert.equal(s.nextDueAt, iso(16));
});

test('urgency: the worst active schedule wins; ended schedules are ignored', () => {
  const schedules = [med(), feed({ id: 's2', startsAt: iso(20) }), med({ id: 's3', active: false })];
  assert.equal(patientUrgency('p1', schedules, [], at(8, 30)), 'overdue');
  assert.equal(patientUrgency('p1', [med({ active: false })], [], at(9)), undefined);
});

/* ------------------------------- weights / volume ------------------------------- */

test('latest weight is the most recent entry, not the last in the array', () => {
  const p = patient({ weights: [
    { grams: 400, recordedAt: iso(12), recordedBy: 'u1' },
    { grams: 450, recordedAt: iso(7), recordedBy: 'u1' },
  ] });
  assert.equal(latestWeightGrams(p), 400);
});

test('volume: 420 g at 0.2 mg/kg, 1.5 mg/mL -> 0.056 mL', () => {
  // 0.42 kg x 0.2 = 0.084 mg; / 1.5 = 0.056 mL
  const v = medicationVolumeMl(0.2, 420, 1.5)!;
  assert.ok(Math.abs(v - 0.056) < 1e-12, String(v));
});

test('volume: missing or zero inputs give undefined, not 0 or NaN', () => {
  assert.equal(medicationVolumeMl(0.2, 0, 1.5), undefined);
  assert.equal(medicationVolumeMl(NaN, 420, 1.5), undefined);
});

test('recheck: a 5% weight change flags the volume; 4.9% does not', () => {
  const basis = { doseMgPerKg: 0.2, concentrationMgPerMl: 1.5, weightGramsAtCalculation: 400 };
  const m = med({ basis });
  assert.equal(volumeNeedsRecheck(m, patient({ weights: [{ grams: 380, recordedAt: iso(9), recordedBy: 'u1' }] })), true);   // -5%
  assert.equal(volumeNeedsRecheck(m, patient({ weights: [{ grams: 420, recordedAt: iso(9), recordedBy: 'u1' }] })), true);   // +5%
  assert.equal(volumeNeedsRecheck(m, patient({ weights: [{ grams: 380.4, recordedAt: iso(9), recordedBy: 'u1' }] })), false); // -4.9%
});

test('recheck: no basis or no current weight is not a recheck', () => {
  assert.equal(volumeNeedsRecheck(med(), patient()), false);
  assert.equal(volumeNeedsRecheck(med({ basis: { doseMgPerKg: 1, concentrationMgPerMl: 1, weightGramsAtCalculation: 400 } }), patient({ weights: [] })), false);
});

/* ---------------------------------- handover ---------------------------------- */

test('handover: critical patients first, overdue first, refusals and weight rechecks surfaced', () => {
  const p1 = patient({ id: 'p1', caseId: 'W-101', status: 'stable' });
  const p2 = patient({ id: 'p2', caseId: 'W-102', taxonName: 'Hedgehog', status: 'critical',
    weights: [{ grams: 600, recordedAt: iso(9), recordedBy: 'u1' }] });
  const schedules = [
    med({ id: 's1', patientId: 'p1' }),
    med({ id: 's9', patientId: 'p2', agentName: 'Enrofloxacin', volumeMl: 0.12,
          basis: { doseMgPerKg: 10, concentrationMgPerMl: 50, weightGramsAtCalculation: 700 } }),
    feed({ id: 's2', patientId: 'p1', startsAt: iso(14) }),
  ];
  const log = [
    given(8, 0, { scheduleId: 's1', patientId: 'p1' }),
    given(8, 5, { id: 'r1', scheduleId: 's9', patientId: 'p2', outcome: 'refused', note: 'spat out' }),
  ];
  const text = handoverText({ patients: [p1, p2], schedules, log, now: at(12), handedOverBy: 'Dr Test' });

  assert.ok(text.startsWith('WARD HANDOVER\n14/09 12:00 by Dr Test\n2 patients'), text.slice(0, 80));
  assert.ok(text.indexOf('W-102') < text.indexOf('W-101'), 'critical patient must come first');
  assert.match(text, /W-102  Hedgehog  \[CRITICAL\]/);
  assert.match(text, /REFUSED Enrofloxacin at 14\/09 08:05 - spat out/);
  assert.match(text, /WEIGHT HAS CHANGED SINCE THIS VOLUME WAS CALCULATED/); // 600 vs 700 g
  assert.match(text, /MED   Meloxicam 0\.06 mL PO q8h\n\s+GIVEN · next 14\/09 16:00 · last 14\/09 08:00/);
  assert.match(text, /FEED  Critical care formula 4 mL crop gavage q4h/);
});

test('handover: discharged patients are excluded; an empty ward says so', () => {
  const text = handoverText({ patients: [patient({ dischargedAt: iso(10) })], schedules: [], log: [], now: at(12), handedOverBy: 'x' });
  assert.match(text, /0 patients/);
  assert.match(text, /No patients on the ward\./);
});

test('handover: plain ASCII apart from the middle dot, nothing that breaks when pasted', () => {
  const text = handoverText({ patients: [patient()], schedules: [med()], log: [], now: at(12), handedOverBy: 'x' });
  assert.ok([...text].every((c) => c.charCodeAt(0) < 128 || c === '·' || c === '-'), 'unexpected character in handover');
});
