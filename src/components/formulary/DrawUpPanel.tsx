import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { Segmented } from '@/components/ui/Segmented';
import { useStrengths } from '@/state/StrengthsContext';
import { colors, radii, spacing, touchTarget, typography } from '@/theme';
import {
  compatibleStrengthUnits,
  drawUpVolume,
  formatFigure,
  parseNumber,
  strengthLabel,
  type DoseAmount,
  type StrengthUnit,
} from '@/utils/calculators';

/**
 * Turns a calculated amount into the volume to draw up, using the clinic's
 * stocked strength for this drug. The strength is entered once per drug and
 * then shared by every dose card of that drug, in every species.
 */
export function DrawUpPanel({ agentKey, amounts }: { agentKey: string; amounts: DoseAmount[] }) {
  const strengths = useStrengths();
  const units = compatibleStrengthUnits(amounts[0]?.unit ?? '');
  const saved = strengths.strengthsFor(agentKey).filter((s) => units.includes(s.unit));
  const selected = strengths.selectedFor(agentKey);
  const current = selected && units.includes(selected.unit) ? selected : saved[0];

  // Undefined until the user taps: a drug with a saved strength opens by
  // itself, so the volume is there without a tap; one with none starts closed.
  const [openChoice, setOpen] = useState<boolean | undefined>();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [unit, setUnit] = useState<StrengthUnit>(units[0] ?? 'mg/mL');

  if (!units.length || amounts.some((a) => compatibleStrengthUnits(a.unit).join() !== units.join())) return null;

  const value = parseNumber(text);
  const save = () => {
    if (value === undefined || value <= 0) return;
    strengths.add(agentKey, value, unit);
    setText('');
    setAdding(false);
  };

  const open = openChoice ?? saved.length > 0;
  const volumes = current ? amounts.map((a) => ({ a, v: drawUpVolume(a, current) })) : [];
  const tooSmall = volumes.some((x) => x.v?.tooSmall);

  return (
    <View style={styles.wrap}>
      {/* Collapsed by default so the calculated dose stays the first thing read.
          A too-small volume still shows on the closed button. */}
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}>
        <Ionicons aria-hidden name="eyedrop-outline" size={16} color={colors.textPrimary} />
        <Text style={styles.toggleText}>Draw up</Text>
        {tooSmall ? <Ionicons aria-label="Volume too small to measure" name="warning" size={16} color={colors.statusDueSoon} /> : null}
        <Ionicons aria-hidden name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
      </Pressable>

      {open ? (
      <View style={styles.body}>
      <View style={styles.headRow}>
        {saved.length ? (
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Product strength">
            {saved.map((s) => {
              const on = s.id === current?.id;
              return (
                <View key={s.id} style={[styles.chip, on && styles.chipOn]}>
                  <Pressable accessibilityRole="radio" aria-checked={on} onPress={() => strengths.select(agentKey, s.id)} hitSlop={6}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{strengthLabel(s)}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${strengthLabel(s)}`}
                    onPress={() => strengths.remove(agentKey, s.id)}
                    hitSlop={8}
                    style={styles.chipDelete}>
                    <Ionicons aria-hidden name="close" size={14} color={on ? colors.background : colors.textSecondary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      {current ? (
        volumes.map(({ a, v }, i) =>
          v ? (
            <Text key={i} style={styles.volume} selectable>
              {a.label ? <Text style={styles.volLabel}>{a.label}  </Text> : null}
              {a.qualifier ? `${a.qualifier} ` : ''}
              {formatFigure(v.lo)}
              {v.hi != null ? `–${formatFigure(v.hi)}` : ''} {v.unit}
            </Text>
          ) : null,
        )
      ) : !adding ? (
        <Text style={styles.hint}>Add the strength you stock to see the volume to draw up.</Text>
      ) : null}

      {tooSmall ? (
        <View style={styles.warn} accessibilityRole="alert">
          <Text style={styles.warnText}>
            Below 0.02 mL, which a 1 mL syringe cannot measure reliably. Dilute the product, or use a lower strength, and recalculate.
          </Text>
        </View>
      ) : null}

      {adding ? (
        <View style={styles.form}>
          <View style={styles.inputRow}>
            <TextInput
              value={text}
              onChangeText={setText}
              keyboardType="decimal-pad"
              inputMode="decimal"
              placeholder="Strength"
              placeholderTextColor={colors.textDisabled}
              selectionColor={colors.accent}
              style={styles.input}
              accessibilityLabel="Product strength"
              onSubmitEditing={save}
            />
            <Pressable accessibilityRole="button" onPress={save} disabled={value === undefined || value <= 0} style={[styles.saveBtn, (value === undefined || value <= 0) && styles.saveOff]}>
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
          <Segmented options={units.map((u) => ({ id: u, label: u }))} value={unit} onChange={setUnit} />
          <Text style={styles.hint}>Saved for this drug in every species. Tap × on a strength to delete it.</Text>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} hitSlop={8} style={styles.addLink}>
          <Text style={styles.addText}>+ Add strength</Text>
        </Pressable>
      )}
      </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, marginTop: spacing.sm },
  body: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  toggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  togglePressed: { backgroundColor: colors.surfaceRaised },
  toggleText: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  headRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  heading: { ...typography.caption, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: spacing.sm, paddingRight: 6, paddingVertical: 4, borderRadius: radii.pill, borderColor: colors.border, borderWidth: 1 },
  chipDelete: { padding: 2 },
  chipOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  chipTextOn: { color: colors.background },
  volume: { ...typography.figure, fontSize: 22, lineHeight: 28, color: colors.textPrimary, fontWeight: '700' },
  volLabel: { ...typography.label, color: colors.textSecondary, fontWeight: '700' },
  hint: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  warn: { borderLeftColor: colors.statusDueSoon, borderLeftWidth: 3, paddingLeft: spacing.sm },
  warnText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  form: { gap: spacing.sm },
  inputRow: { flexDirection: 'row', gap: spacing.sm },
  input: {
    ...typography.body,
    fontWeight: '700',
    flex: 1,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  saveBtn: { minHeight: touchTarget, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.accent },
  saveOff: { opacity: 0.4 },
  saveText: { ...typography.label, color: colors.onAccent, fontWeight: '700' },
  addLink: { alignSelf: 'flex-start', paddingVertical: spacing.xxs },
  addText: { ...typography.label, color: colors.accent, fontWeight: '700' },
});
