import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';
import type { DueState, PatientStatus } from '@/types';

/*
 * Due-state colours. Overdue is red and due-soon amber, so the two are told
 * apart at a glance across a ward. "Given" is deliberately NOT green -- the
 * palette has no green -- but a quiet neutral, so finished work recedes and
 * outstanding work is what the eye lands on.
 */
const DUE: Record<DueState, { label: string; bg: string; fg: string; border?: string }> = {
  overdue: { label: 'Overdue', bg: colors.statusOverdue, fg: colors.onAccent },
  dueSoon: { label: 'Due soon', bg: colors.statusDueSoon, fg: colors.background },
  completed: { label: 'Given', bg: colors.statusCompleted, fg: colors.onStatusCompleted },
  upcoming: { label: 'Upcoming', bg: 'transparent', fg: colors.textSecondary, border: colors.border },
  ended: { label: 'Stopped', bg: 'transparent', fg: colors.textDisabled, border: colors.border },
};

const PATIENT: Record<PatientStatus, { label: string; bg: string; fg: string; border?: string }> = {
  critical: { label: 'Critical', bg: colors.accent, fg: colors.onAccent },
  holding: { label: 'Holding', bg: 'transparent', fg: colors.textPrimary, border: colors.textSecondary },
  stable: { label: 'Stable', bg: colors.surfaceRaised, fg: colors.textSecondary },
};

function Pill({ label, bg, fg, border }: { label: string; bg: string; fg: string; border?: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }, border ? { borderColor: border, borderWidth: 1 } : null]}>
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

export const DuePill = ({ state }: { state: DueState }) => <Pill {...DUE[state]} />;
export const PatientStatusPill = ({ status }: { status: PatientStatus }) => <Pill {...PATIENT[status]} />;

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.pill },
  text: { ...typography.caption, fontWeight: '700', letterSpacing: 0.3 },
});
