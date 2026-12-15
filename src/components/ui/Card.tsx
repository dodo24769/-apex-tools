import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { KeyValue } from '@/types';
import { colors, layout, radii, spacing, typography } from '@/theme';

/**
 * THE replacement for a table row.
 *
 * Where a table would put "Drug | Dose | Route | Frequency" across a row that
 * clips on a phone, a Card puts the drug in bold at the top and each attribute
 * on its own labelled line beneath. It always fits the width it is given.
 */
export function Card({
  title,
  eyebrow,
  action,
  children,
  rows,
}: {
  title?: string;
  /** Small label above the title, e.g. a category. */
  eyebrow?: string;
  /** A text action at the right of the title row, e.g. "Edit". */
  action?: { label: string; onPress: () => void };
  rows?: KeyValue[];
  children?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      {title || action ? (
        <View style={styles.titleRow}>
          {title ? <Text style={styles.title}>{title}</Text> : <View />}
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title ? `${action.label} ${title}` : action.label}
              onPress={action.onPress}
              hitSlop={12}>
              <Text style={styles.action}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {rows?.map((r, i) => (
        <KeyValueRow key={`${r.label}-${i}`} label={r.label} value={r.value} last={i === rows.length - 1} />
      ))}
      {children}
    </View>
  );
}

/**
 * One labelled value. The label sits ABOVE the value, not beside it: a long
 * dose string such as "0.5-1 mg/kg IM, IV q8-12h x 5-7 days" then wraps onto
 * as many lines as it needs, instead of fighting a label for horizontal space.
 */
export function KeyValueRow({
  label,
  value,
  emphasis,
  last,
}: {
  label: string;
  value: string;
  /** Render the value as a calculated figure in the accent colour. */
  emphasis?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Text style={emphasis ? styles.figure : styles.value} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    gap: spacing.sm,
  },
  eyebrow: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { ...typography.heading, color: colors.textPrimary, flexShrink: 1 },
  action: { ...typography.label, color: colors.accent },
  row: { paddingVertical: spacing.sm, gap: spacing.xxs },
  rowDivider: { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.body, color: colors.textPrimary },
  figure: { ...typography.figure, color: colors.accent },
});
