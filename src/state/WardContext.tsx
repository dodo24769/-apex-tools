import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { nextDueAt } from '@/features/ward/logic';
import { cancelReminders, configureNotifications, ensureNotificationPermission, scheduleReminder } from '@/services/notifications';
import { useAuth } from '@/state/AuthContext';
import type { AdministrationLogEntry, FeedSchedule, MedicationSchedule, Patient, PatientStatus, Schedule } from '@/types';
import { formatFigure } from '@/utils/calculators';

/**
 * The ward: patients, their feed and medication schedules, and the
 * administration log. Offline-first -- everything lives on the device and is
 * written after every change, so a crash or a flat battery loses at most the
 * action in progress.
 *
 * Stored per signed-in user. A guest (field mode) has a ward of its own that
 * stays on this device.
 */

interface WardData {
  patients: Patient[];
  schedules: Schedule[];
  log: AdministrationLogEntry[];
}

const EMPTY: WardData = { patients: [], schedules: [], log: [] };
const storageKey = (userId: string) => `apex.ward.v1.${userId.replace(/[^A-Za-z0-9._-]/g, '_')}`;

/* Hermes has no crypto.randomUUID on every platform; ids only need to be
   unique on this device. */
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export type NewPatient = Omit<Patient, 'id' | 'admittedAt' | 'weights' | 'dischargedAt'> & { weightGrams?: number };
export type NewFeed = Omit<FeedSchedule, 'id' | 'notificationIds' | 'active'>;
export type NewMedication = Omit<MedicationSchedule, 'id' | 'notificationIds' | 'active'>;

interface WardValue extends WardData {
  hydrated: boolean;
  clinicianId: string;
  addPatient(input: NewPatient): string;
  setStatus(patientId: string, status: PatientStatus): void;
  addWeight(patientId: string, grams: number): void;
  discharge(patientId: string): void;
  addSchedule(input: NewFeed | NewMedication): Promise<string>;
  stopSchedule(scheduleId: string): Promise<void>;
  record(scheduleId: string, outcome: AdministrationLogEntry['outcome'], note?: string): Promise<void>;
}

const Ctx = createContext<WardValue | null>(null);

function reminderText(s: Schedule, patient: Patient | undefined) {
  const who = patient ? `${patient.caseId} ${patient.taxonName}` : 'Ward patient';
  const what = s.kind === 'feed' ? `Feed: ${s.dietType} ${s.amount.value} ${s.amount.unit}` : `Medication: ${s.agentName} ${formatFigure(s.volumeMl)} mL ${s.route}`;
  return { title: `Due now · ${who}`, body: what };
}

export function WardProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.userId ?? 'guest';
  const [data, setData] = useState<WardData>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const loadedFor = useRef<string | null>(null);
  // The latest data, readable from async actions without going stale.
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    void configureNotifications();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadedFor.current = null;
    setHydrated(false);
    AsyncStorage.getItem(storageKey(userId))
      .then((raw) => {
        if (cancelled) return;
        let parsed: WardData = EMPTY;
        if (raw) {
          try {
            const v = JSON.parse(raw) as Partial<WardData>;
            parsed = { patients: v.patients ?? [], schedules: v.schedules ?? [], log: v.log ?? [] };
          } catch {
            // A corrupt store must not crash the ward; start empty rather than guess.
            parsed = EMPTY;
          }
        }
        setData(parsed);
        loadedFor.current = userId;
        setHydrated(true);
      })
      .catch(() => {
        if (cancelled) return;
        loadedFor.current = userId;
        setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Written after every change -- and never before hydration, or the empty
  // initial state would overwrite the saved ward it is about to load.
  useEffect(() => {
    if (!hydrated || loadedFor.current !== userId) return;
    void AsyncStorage.setItem(storageKey(userId), JSON.stringify(data)).catch(() => undefined);
  }, [data, hydrated, userId]);

  const update = useCallback((fn: (d: WardData) => WardData) => setData((d) => fn(d)), []);

  const reschedule = useCallback(async (schedule: Schedule, log: AdministrationLogEntry[]) => {
    await cancelReminders(schedule.notificationIds);
    if (!schedule.active) return [];
    const patient = dataRef.current.patients.find((p) => p.id === schedule.patientId);
    const id = await scheduleReminder({ due: nextDueAt(schedule, log), ...reminderText(schedule, patient) });
    return id ? [id] : [];
  }, []);

  const value = useMemo<WardValue>(
    () => ({
      ...data,
      hydrated,
      clinicianId: userId,

      addPatient: (input) => {
        const id = newId('pt');
        const now = new Date().toISOString();
        const { weightGrams, ...rest } = input;
        const patient: Patient = {
          ...rest,
          id,
          admittedAt: now,
          weights: weightGrams && weightGrams > 0 ? [{ grams: weightGrams, recordedAt: now, recordedBy: userId }] : [],
        };
        update((d) => ({ ...d, patients: [...d.patients, patient] }));
        return id;
      },

      setStatus: (patientId, status) =>
        update((d) => ({ ...d, patients: d.patients.map((p) => (p.id === patientId ? { ...p, status } : p)) })),

      addWeight: (patientId, grams) => {
        if (!(grams > 0)) return;
        const entry = { grams, recordedAt: new Date().toISOString(), recordedBy: userId };
        update((d) => ({
          ...d,
          patients: d.patients.map((p) => (p.id === patientId ? { ...p, weights: [...p.weights, entry] } : p)),
        }));
      },

      discharge: (patientId) => {
        const ids = dataRef.current.schedules.filter((s) => s.patientId === patientId).flatMap((s) => s.notificationIds);
        void cancelReminders(ids);
        const now = new Date().toISOString();
        update((d) => ({
          ...d,
          patients: d.patients.map((p) => (p.id === patientId ? { ...p, dischargedAt: now } : p)),
          schedules: d.schedules.map((s) => (s.patientId === patientId ? { ...s, active: false, notificationIds: [] } : s)),
        }));
      },

      addSchedule: async (input) => {
        const id = newId('sc');
        const schedule = { ...input, id, active: true, notificationIds: [] } as Schedule;
        update((d) => ({ ...d, schedules: [...d.schedules, schedule] }));
        await ensureNotificationPermission();
        const ids = await reschedule(schedule, dataRef.current.log);
        if (ids.length) {
          update((d) => ({ ...d, schedules: d.schedules.map((s) => (s.id === id ? { ...s, notificationIds: ids } : s)) }));
        }
        return id;
      },

      stopSchedule: async (scheduleId) => {
        const s = dataRef.current.schedules.find((x) => x.id === scheduleId);
        if (s) await cancelReminders(s.notificationIds);
        update((d) => ({
          ...d,
          schedules: d.schedules.map((x) => (x.id === scheduleId ? { ...x, active: false, notificationIds: [] } : x)),
        }));
      },

      record: async (scheduleId, outcome, note) => {
        const s = dataRef.current.schedules.find((x) => x.id === scheduleId);
        if (!s) return;
        const entry: AdministrationLogEntry = {
          id: newId('ad'),
          scheduleId,
          patientId: s.patientId,
          administeredAt: new Date().toISOString(),
          clinicianId: userId,
          outcome,
          ...(note?.trim() ? { note: note.trim() } : {}),
        };
        // The log entry is written FIRST and on its own. Rescheduling the
        // reminder happens after, and cannot undo or delay the record.
        const log = [...dataRef.current.log, entry];
        update((d) => ({ ...d, log: [...d.log, entry] }));
        const ids = await reschedule(s, log);
        update((d) => ({ ...d, schedules: d.schedules.map((x) => (x.id === scheduleId ? { ...x, notificationIds: ids } : x)) }));
      },
    }),
    [data, hydrated, userId, update, reschedule],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWard(): WardValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useWard must be used inside <WardProvider>.');
  return ctx;
}

/** A clock that re-renders on an interval, so due pills change without a tap. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
