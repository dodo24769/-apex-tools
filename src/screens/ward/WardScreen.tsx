import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { NavPressable } from '@/components/ui/NavPressable';
import { Screen } from '@/components/ui/Screen';
import { DuePill, PatientStatusPill } from '@/components/ward/StatusPill';
import { formatWeight, formatWhen, handoverText, latestWeightGrams, patientUrgency, scheduleStatus, STATE_RANK } from '@/features/ward/logic';
import { useAuth } from '@/state/AuthContext';
import { useNow, useWard } from '@/state/WardContext';
import { colors, layout, radii, spacing, typography } from '@/theme';
import type { PatientStatus } from '@/types';

const STATUS_RANK: Record<PatientStatus, number> = { critical: 0, holding: 1, stable: 2 };

/** The ward at a glance: most urgent patient first. */
export function WardScreen() {
  const { patients, schedules, log, hydrated } = useWard();
  const { profile, session } = useAuth();
  const now = useNow();
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');

  if (!hydrated) return <Screen title="Ward" />;

  const active = patients.filter((p) => !p.dischargedAt);
  const rows = active
    .map((p) => {
      const urgency = patientUrgency(p.id, schedules, log, now);
      const next = schedules
        .filter((s) => s.patientId === p.id)
        .map((s) => scheduleStatus(s, log, now))
        .filter((st) => st.state !== 'ended' && st.nextDueAt)
        .sort((a, b) => Date.parse(a.nextDueAt!) - Date.parse(b.nextDueAt!))[0];
      return { p, urgency, next };
    })
    .sort(
      (a, b) =>
        (a.urgency ? STATE_RANK[a.urgency] : 9) - (b.urgency ? STATE_RANK[b.urgency] : 9) ||
        STATUS_RANK[a.p.status] - STATUS_RANK[b.p.status],
    );

  const copyHandover = async () => {
    const by = profile ? [profile.prefix, profile.fullName].filter(Boolean).join(' ') : session?.mode === 'guest' ? 'Field mode' : session?.email ?? 'Unknown';
    const text = handoverText({ patients, schedules, log, now: new Date(), handedOverBy: by });
    try {
      const ok = await Clipboard.setStringAsync(text);
      setCopied(ok === false ? 'failed' : 'done');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied('idle'), 4000);
  };

  return (
    <Screen title="Ward" subtitle={`${active.length} patient${active.length === 1 ? '' : 's'}`}>
      <View style={styles.actions}>
        <NavPressable href="/ward/new" style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}>
          <Text style={styles.primaryText}>Admit patient</Text>
        </NavPressable>
        <Button label={copied === 'done' ? 'Handover copied' : copied === 'failed' ? 'Copy failed, try again' : 'Copy handover'} variant="secondary" onPress={copyHandover} />
      </View>

      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No patients on the ward</Text>
          <Text style={styles.emptyBody}>Admit a patient to schedule feeds and medications.</Text>
        </View>
      ) : null}

      {rows.map(({ p, urgency, next }) => (
        <NavPressable
          key={p.id}
          href={{ pathname: '/ward/[patient]', params: { patient: p.id } }}
          accessibilityLabel={`${p.caseId}, ${p.taxonName}, ${p.status}${urgency ? `, ${urgency}` : ''}`}
          style={({ pressed }) => [styles.card, urgency === 'overdue' && styles.cardOverdue, pressed && styles.cardPressed]}>
          <View style={styles.cardTop}>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.caseId}>{p.caseId}</Text>
              <Text style={styles.taxon}>{p.taxonName}</Text>
            </View>
            <PatientStatusPill status={p.status} />
          </View>
          <Text style={styles.meta}>
            {p.housing || 'No housing recorded'} · {formatWeight(latestWeightGrams(p))}
          </Text>
          {urgency ? (
            <View style={styles.dueRow}>
              <DuePill state={urgency} />
              {next?.nextDueAt ? <Text style={styles.meta}>Next {formatWhen(next.nextDueAt)}</Text> : null}
            </View>
          ) : (
            <Text style={styles.meta}>No active feeds or medications</Text>
          )}
        </NavPressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  primary: {
    minHeight: 48,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: { backgroundColor: colors.accentPressed },
  primaryText: { ...typography.heading, color: colors.onAccent },
  empty: { padding: spacing.xl, alignItems: 'center', gap: spacing.xs },
  emptyTitle: { ...typography.heading, color: colors.textPrimary },
  emptyBody: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  card: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
  },
  cardOverdue: { borderColor: colors.accent, borderWidth: 1 },
  cardPressed: { backgroundColor: colors.surfaceRaised },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  cardTitleWrap: { flex: 1, gap: spacing.xxs },
  caseId: { ...typography.caption, color: colors.textSecondary, fontWeight: '700', letterSpacing: 0.4 },
  taxon: { ...typography.heading, color: colors.textPrimary },
  meta: { ...typography.caption, color: colors.textSecondary },
  dueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
