import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing, touchTarget, typography } from '@/theme';

export interface PickerItem {
  id: string;
  label: string;
  /** Right-aligned detail, e.g. a dialling code. */
  detail?: string;
  /** Extra text the search matches against but does not display. */
  keywords?: string;
}

/**
 * A field that opens a full-screen searchable list. Used for country and
 * dialling code, where 245 entries make a plain dropdown unusable.
 *
 * Search matches the label, the id, the detail and the keywords, so "united",
 * "GB", "44" and "+44" all find the United Kingdom.
 */
export function SearchPicker({
  label,
  placeholder,
  items,
  value,
  onChange,
  error,
  display,
}: {
  label: string;
  placeholder: string;
  items: readonly PickerItem[];
  value: string | undefined;
  onChange: (id: string) => void;
  error?: string;
  /** How the chosen item reads in the closed field. Defaults to its label. */
  display?: (item: PickerItem) => string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = items.find((i) => i.id === value);

  const filtered = useMemo(() => {
    const raw = query.trim().toLowerCase();
    if (!raw) return items;
    const q = raw.replace(/^\+/, '');
    // A numeric query is a dialling code, and a code is matched from its
    // START: "+44" must find the UK, not Angola's +244.
    if (/^\d+$/.test(q)) {
      return items.filter((i) => i.detail?.replace(/^\+/, '').startsWith(q));
    }
    return items.filter((i) =>
      [i.label, i.id, i.keywords].filter(Boolean).some((s) => s!.toLowerCase().includes(q)),
    );
  }, [items, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected ? selected.label : 'not chosen'}`}
        onPress={() => setOpen(true)}
        style={[styles.field, error && styles.fieldError]}>
        <Text style={[styles.value, !selected && styles.placeholder]} numberOfLines={1}>
          {selected ? (display ? display(selected) : selected.label) : placeholder}
        </Text>
        <Ionicons aria-hidden name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={12}>
              <Ionicons name="close" size={26} color={colors.textPrimary} />
            </Pressable>
          </View>
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={colors.textDisabled}
            selectionColor={colors.accent}
            autoCorrect={false}
            autoCapitalize="none"
            style={styles.search}
            accessibilityLabel={`Search ${label}`}
          />
          <FlatList
            data={filtered}
            keyExtractor={(i) => i.id}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            ListEmptyComponent={<Text style={styles.empty}>No matches</Text>}
            renderItem={({ item }) => {
              const on = item.id === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  aria-selected={on}
                  onPress={() => {
                    onChange(item.id);
                    close();
                  }}
                  style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}>
                  <Text style={[styles.itemLabel, on && styles.itemLabelOn]}>{item.label}</Text>
                  {item.detail ? <Text style={styles.itemDetail}>{item.detail}</Text> : null}
                  {on ? <Ionicons aria-hidden name="checkmark" size={20} color={colors.accent} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  field: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  fieldError: { borderColor: colors.accent },
  value: { ...typography.body, color: colors.textPrimary, flex: 1 },
  placeholder: { color: colors.textDisabled },
  error: { ...typography.caption, color: colors.accent },
  sheet: { flex: 1, backgroundColor: colors.background },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sheetTitle: { ...typography.title, color: colors.textPrimary },
  search: {
    ...typography.body,
    minHeight: touchTarget,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  item: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemPressed: { backgroundColor: colors.surface },
  itemLabel: { ...typography.body, color: colors.textPrimary, flex: 1 },
  itemLabelOn: { fontWeight: '700' },
  itemDetail: { ...typography.label, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', padding: spacing.xl },
});
